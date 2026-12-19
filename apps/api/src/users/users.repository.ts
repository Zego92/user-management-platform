import { Injectable } from '@nestjs/common';
import type { Db } from '@/database/db.js';
import {
  isRecordNotFound,
  isUniqueViolation,
} from '@/database/prisma-errors.js';
import { PrismaService } from '@/database/prisma.service.js';
import type { User } from '@/generated/prisma/client.js';
import { UserStatus } from '@/generated/prisma/enums.js';
import {
  EmailAlreadyTakenError,
  InactiveUserNameChangeError,
  UserNotFoundError,
} from './users.errors.js';

export interface NewUser {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  status?: UserStatus;
  loginsCounter?: number;
}

export interface UserChanges {
  email?: string;
  firstName?: string;
  lastName?: string;
  status?: UserStatus;
}

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    skip: number,
    take: number,
  ): Promise<{ items: User[]; total: number }> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip,
        take,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.user.count(),
    ]);
    return { items, total };
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(data: NewUser, db: Db = this.prisma): Promise<User> {
    try {
      return await db.user.create({ data });
    } catch (error) {
      if (isUniqueViolation(error)) throw new EmailAlreadyTakenError();
      throw error;
    }
  }

  update(id: string, changes: UserChanges): Promise<User> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await this.applyChanges(tx, id, changes);
      if (changes.status === UserStatus.INACTIVE) {
        await tx.session.updateMany({
          where: { userId: id, terminatedAt: null },
          data: { terminatedAt: new Date() },
        });
      }
      return updated;
    });
  }

  async delete(id: string): Promise<void> {
    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      if (isRecordNotFound(error)) throw new UserNotFoundError(id);
      throw error;
    }
  }

  async recordLoginIfActive(id: string, db: Db): Promise<User | null> {
    try {
      return await db.user.update({
        where: { id, status: UserStatus.ACTIVE },
        data: { loginsCounter: { increment: 1 } },
      });
    } catch (error) {
      if (isRecordNotFound(error)) return null;
      throw error;
    }
  }

  private async applyChanges(
    tx: Db,
    id: string,
    changes: UserChanges,
  ): Promise<User> {
    try {
      return await tx.user.update({
        where: { id, ...renameGuard(changes) },
        data: changes,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new EmailAlreadyTakenError();
      if (!isRecordNotFound(error)) throw error;
      const exists = await tx.user.count({ where: { id } });
      if (exists === 0) throw new UserNotFoundError(id);
      throw new InactiveUserNameChangeError();
    }
  }
}

function renameGuard({ firstName, lastName }: UserChanges) {
  if (firstName === undefined && lastName === undefined) return {};
  const unchangedNames = {
    ...(firstName === undefined ? {} : { firstName }),
    ...(lastName === undefined ? {} : { lastName }),
  };
  return { OR: [{ status: UserStatus.ACTIVE }, unchangedNames] };
}
