import { CamelCasePlugin, Kysely, sql } from 'kysely';
import { PostgresJSDialect } from 'kysely-postgres-js';
import postgres = require('postgres');
import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { SignupService } from './services/signup.service';
import { AuthService } from './services/auth.service';
import { UserRepo } from '../../database/repos/user/user.repo';
import { WorkspaceService } from '../workspace/services/workspace.service';
import { up, down } from '../../database/migrations/20270102T190000-lab-signup';

const databaseUrl = process.env.TEST_DATABASE_URL;

(databaseUrl ? describe : describe.skip)('shared registration', () => {
  it('joins two members, rejects duplicates, scopes links and preserves existing logins', async () => {
    const db = new Kysely<any>({
      dialect: new PostgresJSDialect({
        postgres: postgres(databaseUrl, { max: 1 }),
      }),
      plugins: [new CamelCasePlugin()],
    });
    try {
      await sql`
        CREATE TEMP TABLE workspaces (
          id text primary key, deleted_at timestamp, enforce_sso boolean default false,
          default_role text default 'admin'
        );
        CREATE TEMP TABLE users (
          id uuid primary key default gen_random_uuid(), email text not null,
          name text, email_verified_at timestamp, avatar_url text, role text,
          workspace_id text, locale text, settings jsonb, last_login_at timestamp,
          deactivated_at timestamp, created_at timestamp, updated_at timestamp,
          deleted_at timestamp, has_generated_password boolean, password text
        );
        INSERT INTO workspaces(id) VALUES ('lab'), ('another');
      `.execute(db);
      await up(db);
      const users = new UserRepo(db as any, { emit: jest.fn() } as any);
      const audit = { log: jest.fn(), setActorId: jest.fn() };
      const signup = new SignupService(
        users,
        { findById: async () => ({}) } as any,
        Object.assign(Object.create(WorkspaceService.prototype), { db }),
        { addUserToDefaultGroup: jest.fn() } as any,
        db as any,
        audit as any,
      );
      const auth: AuthService = Object.assign(
        Object.create(AuthService.prototype),
        {
          userRepo: users,
          auditService: audit,
          sessionService: {
            createSessionAndToken: async (user: { id: string }) => user.id,
          },
          environmentService: {
            isCloud: () => false,
            getAppSecret: () => 'test',
          },
        },
      );
      const { token } = await signup.setLabSignupLink('lab', true);
      const credentials = {
        name: 'Member A',
        password: 'test-password',
        token: token!,
      };
      const first = await signup.labSignup(credentials, 'lab');
      const second = await signup.labSignup(
        { ...credentials, name: 'Member B' },
        'lab',
      );
      expect(first.role).toBe('member');
      expect(second.role).toBe('member');
      await expect(
        signup.labSignup({ ...credentials, name: 'member a' }, 'lab'),
      ).rejects.toThrow(ConflictException);
      await expect(signup.labSignup(credentials, 'another')).rejects.toThrow(
        ForbiddenException,
      );
      const login = { username: 'Member A', password: credentials.password };
      expect(await auth.login(login, 'lab')).toBe(first.id);
      await expect(auth.login(login, 'another')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(
        auth.login({ email: first.email, password: login.password }, 'lab'),
      ).rejects.toThrow(UnauthorizedException);
      const existing = await users.insertUser({
        name: 'Owner',
        email: 'owner@example.org',
        password: login.password,
        workspaceId: 'lab',
        role: 'owner',
      });
      expect(
        await auth.login(
          { email: existing.email, password: login.password },
          'lab',
        ),
      ).toBe(existing.id);
      const rotated = await signup.setLabSignupLink('lab', true);
      await expect(signup.labSignup(credentials, 'lab')).rejects.toThrow(
        ForbiddenException,
      );
      await signup.setLabSignupLink('lab', false);
      await expect(
        signup.labSignup({ ...credentials, token: rotated.token! }, 'lab'),
      ).rejects.toThrow(ForbiddenException);
      expect(await auth.login(login, 'lab')).toBe(first.id);
      await db
        .updateTable('users')
        .set({ deactivatedAt: new Date() })
        .where('id', '=', first.id)
        .execute();
      await expect(auth.login(login, 'lab')).rejects.toThrow(
        UnauthorizedException,
      );
      await down(db);
    } finally {
      await db.destroy();
    }
  });
});
