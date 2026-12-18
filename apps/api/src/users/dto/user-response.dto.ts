import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from '../../generated/prisma/enums.js';

export class UserResponseDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;

  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus' })
  status: UserStatus;

  loginsCounter: number;
  createdAt: Date;
  updatedAt: Date;
}

export class UsersPageDto {
  items: UserResponseDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
