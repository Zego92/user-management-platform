import type { User } from '../generated/prisma/client.js';
import type { UserResponseDto } from './dto/user-response.dto.js';

export function toUserResponse(user: User): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    loginsCounter: user.loginsCounter,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
