import { Injectable } from '@nestjs/common';
import type { Db } from '@/database/db.js';
import { PrismaService } from '@/database/prisma.service.js';
import type { Session, User } from '@/generated/prisma/client.js';

export interface NewSession {
  userId: string;
  tokenHash: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

export type SessionWithUser = Session & { user: User };

@Injectable()
export class SessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: NewSession, db: Db = this.prisma): Promise<Session> {
    return db.session.create({ data });
  }

  findById(id: string): Promise<Session | null> {
    return this.prisma.session.findUnique({ where: { id } });
  }

  findByTokenHash(tokenHash: string): Promise<SessionWithUser | null> {
    return this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async renew(
    id: string,
    at: Date,
    { idleCutoff, renewalCutoff }: { idleCutoff: Date; renewalCutoff: Date },
  ): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: {
        id,
        terminatedAt: null,
        expiresAt: { gt: at },
        lastSeenAt: { gt: idleCutoff, lte: renewalCutoff },
      },
      data: { lastSeenAt: at },
    });
    return count === 1;
  }

  async terminate(id: string, at: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id, terminatedAt: null },
      data: { terminatedAt: at },
    });
  }
}
