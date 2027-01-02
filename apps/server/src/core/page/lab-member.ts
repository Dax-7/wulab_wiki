import { BadRequestException } from '@nestjs/common';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PageIdDto } from './dto/page.dto';

const fields = ['name', 'role', 'research', 'intro', 'avatar', 'body'] as const;
type Field = (typeof fields)[number];

export class LabMemberDto extends PageIdDto {
  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @MaxLength(100)
  role: string;

  @IsString()
  @MaxLength(500)
  research: string;

  @IsString()
  @MaxLength(2000)
  intro: string;

  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  avatarId: string | null;

  @IsArray()
  @ArrayUnique()
  @IsIn(fields, { each: true })
  selected: Field[];

  @IsBoolean()
  candidate: boolean;
}

export type MemberProfile = Omit<LabMemberDto, 'pageId' | 'candidate'>;

export function memberProfile(dto: LabMemberDto): MemberProfile {
  const profile = {
    name: dto.name.trim(),
    role: dto.role.trim(),
    research: dto.research.trim(),
    intro: dto.intro.trim(),
    avatarId: dto.avatarId,
    selected: dto.candidate ? dto.selected : [],
  };
  if (!profile.name) throw new BadRequestException('Name is required');
  if (dto.candidate && !profile.selected.includes('name')) {
    throw new BadRequestException('A public member needs a display name');
  }
  for (const key of ['role', 'research', 'intro'] as const) {
    if (profile.selected.includes(key) && !profile[key]) {
      throw new BadRequestException('Selected field is empty');
    }
  }
  if (profile.selected.includes('avatar') && !profile.avatarId) {
    throw new BadRequestException('Select a page image first');
  }
  return profile;
}

export function publicMember(
  profile: MemberProfile,
  id: string,
  group: string,
  body: string,
  avatar?: string,
) {
  const chosen = new Set(profile.selected);
  if (!chosen.has('name') || !profile.name || !group) {
    throw new BadRequestException('Missing public name or group');
  }
  if (chosen.has('body') && !body.trim())
    throw new BadRequestException('Empty page body');
  if (chosen.has('avatar') && !avatar)
    throw new BadRequestException('Missing avatar');
  return {
    id,
    group,
    title: profile.name,
    body: chosen.has('body') ? body : '',
    ...(chosen.has('role') && { role: profile.role }),
    ...(chosen.has('research') && { research: profile.research }),
    ...(chosen.has('intro') && { intro: profile.intro }),
    ...(chosen.has('avatar') && { avatar }),
  };
}
