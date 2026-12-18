import type { Session, User } from '../../generated/prisma/client.js';
import { UserResponseDto } from '../../users/dto/user-response.dto.js';
import { toUserResponse } from '../../users/user.mapper.js';

export class SessionResponseDto {
  id: string;
  createdAt: Date;
  expiresAt: Date;
}

export class AuthResponseDto {
  user: UserResponseDto;
  session: SessionResponseDto;
}

export function toAuthResponse(user: User, session: Session): AuthResponseDto {
  return {
    user: toUserResponse(user),
    session: {
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    },
  };
}
