import { IsBoolean } from 'class-validator';
import { UserRole } from '../../common/helpers/types/permission';
import { PageIdDto } from './dto/page.dto';

export const TEAM_SECTION = 3;

export const labSections = ['实验室简介', '最新动态', '团队成员', '论文与成果', '实验室指南'];

export function isLabAdmin(user: { role: string }) {
  return user.role === UserRole.OWNER || user.role === UserRole.ADMIN;
}

export class LabDisplayDto extends PageIdDto {
  @IsBoolean()
  featured: boolean;

  @IsBoolean()
  candidate: boolean;
}
