import { Inject, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@/common/security/password-hasher.js';
import type { Db } from '@/database/db.js';
import { PrismaService } from '@/database/prisma.service.js';
import type { Session, User } from '@/generated/prisma/client.js';
import { UserStatus } from '@/generated/prisma/enums.js';
import { UsersRepository } from '@/users/users.repository.js';
import type { AuthContext } from './auth-context.js';
import {
  InactiveUserError,
  InvalidCredentialsError,
  SessionNotFoundError,
} from './auth.errors.js';
import type { SignInDto } from './dto/sign-in.dto.js';
import type { SignUpDto } from './dto/sign-up.dto.js';
import { SessionPolicy } from './session-policy.js';
import { generateSessionToken, hashSessionToken } from './session-token.js';
import { SessionsRepository } from './sessions.repository.js';

export interface IssuedSession {
  user: User;
  session: Session;
  token: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly passwords: PasswordHasher,
    @Inject(SessionPolicy) private readonly policy: SessionPolicy,
  ) {}

  async signUp(dto: SignUpDto): Promise<IssuedSession> {
    const passwordHash = await this.passwords.hash(dto.password);
    return this.prisma.$transaction(async (tx) => {
      const user = await this.users.create(
        {
          email: dto.email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          status: UserStatus.ACTIVE,
          loginsCounter: 1,
        },
        tx,
      );
      return this.issue(user, tx);
    });
  }

  async signIn(dto: SignInDto): Promise<IssuedSession> {
    const user = await this.users.findByEmail(dto.email);
    const valid = await (user
      ? this.passwords.verify(user.passwordHash, dto.password)
      : this.passwords.verifyAgainstDummy(dto.password));
    if (!user || !valid) throw new InvalidCredentialsError();

    return this.prisma.$transaction(async (tx) => {
      const loggedIn = await this.users.recordLoginIfActive(user.id, tx);
      if (!loggedIn) throw new InactiveUserError();
      return this.issue(loggedIn, tx);
    });
  }

  async authenticate(token: string): Promise<AuthContext | null> {
    const found = await this.sessions.findByTokenHash(hashSessionToken(token));
    const now = new Date();
    if (
      !found ||
      found.user.status !== UserStatus.ACTIVE ||
      !this.policy.isUsable(found, now)
    ) {
      return null;
    }

    const { user, ...session } = found;
    if (this.policy.shouldRenew(session, now)) {
      const renewed = await this.sessions.renew(session.id, now, {
        idleCutoff: this.policy.idleCutoff(now),
        renewalCutoff: this.policy.renewalCutoff(now),
      });
      if (renewed) return { user, session: { ...session, lastSeenAt: now } };
      const current = await this.sessions.findById(session.id);
      if (!current || !this.policy.isUsable(current, now)) return null;
      return { user, session: current };
    }
    return { user, session };
  }

  async terminate(sessionId: string): Promise<void> {
    const session = await this.sessions.findById(sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);
    await this.sessions.terminate(sessionId, new Date());
  }

  private async issue(user: User, tx: Db): Promise<IssuedSession> {
    const token = generateSessionToken();
    const now = new Date();
    const session = await this.sessions.create(
      {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        createdAt: now,
        lastSeenAt: now,
        expiresAt: this.policy.expiresAt(now),
      },
      tx,
    );
    return { user, session, token };
  }
}
