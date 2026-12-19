import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiProblems } from '@/common/errors/api-problems.decorator.js';
import { AuthRateLimited } from '@/common/security/auth-rate-limit.js';
import { ParseUuidIdPipe } from '@/common/validation/parse-uuid-id.pipe.js';
import type { AuthContext } from './auth-context.js';
import { AuthService } from './auth.service.js';
import { CurrentAuth } from './current-auth.decorator.js';
import { AuthResponseDto, toAuthResponse } from './dto/auth-response.dto.js';
import { SignInDto } from './dto/sign-in.dto.js';
import { Public } from './public.decorator.js';
import { SessionCookie } from './session-cookie.js';

@ApiProblems(429, 500)
@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: SessionCookie,
  ) {}

  @Public()
  @AuthRateLimited()
  @ApiOperation({ summary: 'Sign in' })
  @ApiProblems(400, 401, 403)
  @Post()
  async signIn(
    @Body() dto: SignInDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const { user, session, token } = await this.auth.signIn(dto);
    this.cookie.write(response, token, session.expiresAt);
    return toAuthResponse(user, session);
  }

  @ApiCookieAuth()
  @ApiOperation({ summary: 'Get the current user and session' })
  @ApiProblems(401)
  @Get('current')
  current(@CurrentAuth() auth: AuthContext): AuthResponseDto {
    return toAuthResponse(auth.user, auth.session);
  }

  @ApiCookieAuth()
  @ApiOperation({ summary: 'Sign out' })
  @ApiProblems(401, 403)
  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.terminate(auth.session.id);
    this.cookie.clear(response);
  }

  @ApiCookieAuth()
  @ApiOperation({ summary: 'End a session by id' })
  @ApiProblems(400, 401, 403, 404)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async terminate(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUuidIdPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.terminate(id);
    if (id === auth.session.id) this.cookie.clear(response);
  }
}
