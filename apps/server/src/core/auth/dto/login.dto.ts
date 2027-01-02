import { IsEmail, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';

export class LoginDto {
  @ValidateIf(dto => dto.username === undefined || dto.email !== undefined)
  @IsNotEmpty()
  @IsEmail()
  email?: string;

  @ValidateIf(dto => dto.username !== undefined)
  @IsNotEmpty()
  @IsString()
  @MaxLength(40)
  username?: string;

  @IsNotEmpty()
  @IsString()
  password: string;
}
