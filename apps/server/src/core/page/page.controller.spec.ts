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

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
