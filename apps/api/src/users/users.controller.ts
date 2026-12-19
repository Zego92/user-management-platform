import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '@/auth/current-auth.decorator.js';
import type { AuthContext } from '@/auth/auth-context.js';
import { ParseUuidIdPipe } from '@/common/validation/parse-uuid-id.pipe.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserResponseDto, UsersPageDto } from './dto/user-response.dto.js';
import { toUserResponse } from './user.mapper.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async list(@Query() query: ListUsersQueryDto): Promise<UsersPageDto> {
    const page = await this.users.list(query.page, query.pageSize);
    return { ...page, items: page.items.map(toUserResponse) };
  }

  @Get(':id')
  async get(
    @Param('id', ParseUuidIdPipe) id: string,
  ): Promise<UserResponseDto> {
    return toUserResponse(await this.users.get(id));
  }

  @Post()
  async create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
    return toUserResponse(await this.users.create(dto));
  }

  @Patch(':id')
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUuidIdPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    return toUserResponse(await this.users.update(auth.user.id, id, dto));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUuidIdPipe) id: string,
  ): Promise<void> {
    await this.users.delete(auth.user.id, id);
  }
}
