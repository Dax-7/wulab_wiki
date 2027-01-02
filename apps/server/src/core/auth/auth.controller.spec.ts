import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { EnvironmentService } from '../../integrations/environment/environment.service';
import { SignupService } from './services/signup.service';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: EnvironmentService, useValue: { isCloud: () => false } },
        { provide: SignupService, useValue: { setLabSignupLink: jest.fn() } },
      ],
    })
      .useMocker(() => ({}))
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('restricts shared link management to admins in the current workspace', async () => {
    const workspace = { id: 'lab' } as any;
    const member = { role: 'member', workspaceId: 'lab' } as any;
    await expect(controller.labSignupStatus(member, workspace)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      controller.labSignupLink(member, workspace, { enabled: true }),
    ).rejects.toThrow(ForbiddenException);
    const admin = { ...member, role: 'admin' };
    await expect(
      controller.labSignupLink(admin, { id: 'other' } as any, {
        enabled: true,
      }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      controller.labSignupLink(admin, workspace, { enabled: true }),
    ).resolves.toBeUndefined();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
