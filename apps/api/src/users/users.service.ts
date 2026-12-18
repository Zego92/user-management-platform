import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../common/security/password-hasher.js';
import type { User } from '../generated/prisma/client.js';
import { UserStatus } from '../generated/prisma/enums.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { UsersRepository, type UserChanges } from './users.repository.js';
import {
  EmptyUpdateError,
  SelfModificationError,
  UserNotFoundError,
} from './users.errors.js';

export interface UsersPage {
  items: User[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordHasher,
  ) {}

  async list(page: number, pageSize: number): Promise<UsersPage> {
    const { items, total } = await this.users.findPage(
      (page - 1) * pageSize,
      pageSize,
    );
    return {
      items,
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async get(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw new UserNotFoundError(id);
    return user;
  }

  async create(dto: CreateUserDto): Promise<User> {
    return this.users.create({
      email: dto.email,
      passwordHash: await this.passwords.hash(dto.password),
      firstName: dto.firstName,
      lastName: dto.lastName,
      status: dto.status ?? UserStatus.ACTIVE,
    });
  }

  async update(actorId: string, id: string, dto: UpdateUserDto): Promise<User> {
    const changes = pickChanges(dto);
    if (Object.keys(changes).length === 0) throw new EmptyUpdateError();
    if (id === actorId && changes.status === UserStatus.INACTIVE) {
      throw new SelfModificationError('deactivate');
    }

    const current = await this.get(id);
    const renames =
      (changes.firstName !== undefined &&
        changes.firstName !== current.firstName) ||
      (changes.lastName !== undefined && changes.lastName !== current.lastName);

    return this.users.update(id, changes, { requireActive: renames });
  }

  async delete(actorId: string, id: string): Promise<void> {
    if (id === actorId) throw new SelfModificationError('delete');
    await this.users.delete(id);
  }
}

function pickChanges(dto: UpdateUserDto): UserChanges {
  return {
    ...(dto.email === undefined ? {} : { email: dto.email }),
    ...(dto.firstName === undefined ? {} : { firstName: dto.firstName }),
    ...(dto.lastName === undefined ? {} : { lastName: dto.lastName }),
    ...(dto.status === undefined ? {} : { status: dto.status }),
  };
}
