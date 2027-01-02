import {
  IsBoolean,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class LabSignupDto {
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().normalize('NFKC') : value,
  )
  @MinLength(2)
  @MaxLength(40)
  @Matches(/^[\p{L}\p{M}\p{N} .·_-]+$/u)
  name: string;

  @IsString()
  @MinLength(8)
  @MaxLength(70)
  password: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token: string;
}

export class LabSignupLinkDto {
  @IsBoolean()
  enabled: boolean;
}

export function labUsername(name: string) {
  return name.trim().normalize('NFKC').toLowerCase();
}
