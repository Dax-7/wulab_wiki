import { Test, TestingModule } from '@nestjs/testing';
import { PageController } from './page.controller';
import { ForbiddenException } from '@nestjs/common';

describe('PageController', () => {
  let controller: PageController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PageController],
    }).useMocker(() => ({})).compile();

    controller = module.get<PageController>(PageController);
  });

  it('rejects non-admins before initializing or changing display settings', async () => {
    const member = { role: 'member' } as any;
    await expect(controller.initializeLab({ spaceId: 'space' }, member))
      .rejects.toThrow(ForbiddenException);
    await expect(controller.setLabDisplay({ pageId: 'page', featured: true, candidate: true }, member))
      .rejects.toThrow(ForbiddenException);
  });

  it('rejects non-admin access to member settings and exports', async () => {
    const user = { role: 'member' } as any;
    const dto = { pageId: 'member-page' };
    await expect(controller.labMember(dto, user)).rejects.toThrow(ForbiddenException);
    await expect(controller.saveLabMember(dto as any, user)).rejects.toThrow(ForbiddenException);
    await expect(controller.exportLabMember(dto, user)).rejects.toThrow(ForbiddenException);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
