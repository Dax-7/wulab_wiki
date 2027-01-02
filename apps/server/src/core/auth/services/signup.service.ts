import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { LabSignupDto, labUsername } from '../dto/lab-signup.dto';
import { CreateUserDto } from '../dto/create-user.dto';
import { WorkspaceService } from '../../workspace/services/workspace.service';
import { CreateWorkspaceDto } from '../../workspace/dto/create-workspace.dto';
import { CreateAdminUserDto } from '../dto/create-admin-user.dto';
import { UserRepo } from '@docmost/db/repos/user/user.repo';
import { WorkspaceRepo } from '@docmost/db/repos/workspace/workspace.repo';
import {
  getWorkspaceDefaultLocale,
  getWorkspaceDefaultPageEditMode,
} from '../../workspace/workspace.util';
import { KyselyDB, KyselyTransaction } from '@docmost/db/types/kysely.types';
import { executeTx } from '@docmost/db/utils';
import { InjectKysely } from 'nestjs-kysely';
import { User, Workspace } from '@docmost/db/types/entity.types';
import { GroupUserRepo } from '@docmost/db/repos/group/group-user.repo';
import { UserRole } from '../../../common/helpers/types/permission';
import { AuditEvent, AuditResource } from '../../../common/events/audit-events';
import {
  AUDIT_SERVICE,
  IAuditService,
} from '../../../integrations/audit/audit.service';

@Injectable()
export class SignupService {
  constructor(
    private userRepo: UserRepo,
    private workspaceRepo: WorkspaceRepo,
    private workspaceService: WorkspaceService,
    private groupUserRepo: GroupUserRepo,
    @InjectKysely() private readonly db: KyselyDB,
    @Inject(AUDIT_SERVICE) private readonly auditService: IAuditService,
  ) {}

  async signup(
    createUserDto: CreateUserDto & { labUsername?: string },
    workspaceId: string,
    trx?: KyselyTransaction,
  ): Promise<User> {
    const userCheck = await this.userRepo.findByEmail(
      createUserDto.email,
      workspaceId,
      { trx },
    );

    if (userCheck) {
      throw new BadRequestException(
        'An account with this email already exists in this workspace',
      );
    }

    const user = await executeTx(
      this.db,
      async (trx) => {
        // create user
        const workspace = await this.workspaceRepo.findById(workspaceId, {
          trx,
        });
        const user = await this.userRepo.insertUser(
          {
            ...createUserDto,
            workspaceId: workspaceId,
            ...(createUserDto.labUsername && { role: UserRole.MEMBER }),
          },
          trx,
          {
            pageEditMode: getWorkspaceDefaultPageEditMode(workspace),
            locale: getWorkspaceDefaultLocale(workspace),
          },
        );

        // add user to workspace
        await this.workspaceService.addUserToWorkspace(
          user.id,
          workspaceId,
          createUserDto.labUsername ? UserRole.MEMBER : undefined,
          trx,
        );

        // add user to default group
        await this.groupUserRepo.addUserToDefaultGroup(
          user.id,
          workspaceId,
          trx,
        );
        return user;
      },
      trx,
    );

    this.auditService.log({
      event: AuditEvent.USER_CREATED,
      resourceType: AuditResource.USER,
      resourceId: user.id,
      changes: {
        after: {
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      metadata: {
        source: createUserDto.labUsername ? 'lab-signup' : 'signup',
      },
    });

    return user;
  }

  async labSignupStatus(workspaceId: string) {
    const workspace = await this.db.selectFrom('workspaces')
      .select('labSignupHash')
      .where('id', '=', workspaceId)
      .where('deletedAt', 'is', null)
      .executeTakeFirst();
    return { enabled: Boolean(workspace?.labSignupHash) };
  }

  async setLabSignupLink(workspaceId: string, enabled: boolean) {
    const token = enabled ? randomBytes(32).toString('hex') : null;
    const result = await this.db.updateTable('workspaces')
      .set({ labSignupHash: token ? createHash('sha256').update(token).digest('hex') : null })
      .where('id', '=', workspaceId)
      .where('deletedAt', 'is', null)
      .executeTakeFirst();
    if (!result.numUpdatedRows) throw new ForbiddenException();
    return { enabled, token };
  }

  async labSignup(dto: LabSignupDto, workspaceId: string) {
    const hash = createHash('sha256').update(dto.token).digest('hex');
    const username = labUsername(dto.name);
    if (!username || !/[\p{L}\p{N}]/u.test(username)) throw new BadRequestException('姓名无效');
    try {
      return await executeTx(this.db, async trx => {
        const workspace = await trx.selectFrom('workspaces').select('id')
          .where('id', '=', workspaceId)
          .where('deletedAt', 'is', null)
          .where('enforceSso', '=', false)
          .where('labSignupHash', '=', hash)
          .forShare().executeTakeFirst();
        if (!workspace) throw new ForbiddenException('注册链接无效或已停用');
        // Docmost requires an email column. This address is never used to sign in.
        return this.signup({
          name: dto.name,
          labUsername: username,
          email: `${randomUUID()}@wlwiki.invalid`,
          password: dto.password,
        }, workspaceId, trx);
      });
    } catch (error) {
      if (error instanceof Error && 'code' in error && 'constraint_name' in error && error.code === '23505' && error.constraint_name === 'users_lab_username_unique') {
        throw new ConflictException('该姓名已注册，请在姓名后加年级区分');
      }
      throw error;
    }
  }

  async initialSetup(
    createAdminUserDto: CreateAdminUserDto,
    trx?: KyselyTransaction,
  ) {
    let user: User,
      workspace: Workspace = null;

    await executeTx(
      this.db,
      async (trx) => {
        // create user
        user = await this.userRepo.insertUser(
          {
            name: createAdminUserDto.name,
            email: createAdminUserDto.email,
            password: createAdminUserDto.password,
            role: UserRole.OWNER,
            emailVerifiedAt: new Date(),
          },
          trx,
        );

        // create workspace with full setup
        const workspaceData: CreateWorkspaceDto = {
          name: createAdminUserDto.workspaceName || 'My workspace',
          hostname: createAdminUserDto.hostname,
        };

        workspace = await this.workspaceService.create(
          user,
          workspaceData,
          trx,
        );

        user.workspaceId = workspace.id;
        return user;
      },
      trx,
    );

    return { user, workspace };
  }
}
