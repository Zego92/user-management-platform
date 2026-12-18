import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { NormalizeEmail, Trim } from '../../common/validation/transforms.js';
import { UserStatus } from '../../generated/prisma/enums.js';

export class CreateUserDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(8, 128)
  password: string;

  @Trim()
  @IsString()
  @Length(1, 100)
  firstName: string;

  @Trim()
  @IsString()
  @Length(1, 100)
  lastName: string;

  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus', required: false })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
