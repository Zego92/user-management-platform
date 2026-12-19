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
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthRateLimited } from '@/common/security/auth-rate-limit.js';
import { ParseUuidIdPipe } from '@/common/validation/parse-uuid-id.pipe.js';
import type { AuthContext } from './auth-context.js';
import { AuthService } from './auth.service.js';
import { CurrentAuth } from './current-auth.decorator.js';
import { AuthResponseDto, toAuthResponse } from './dto/auth-response.dto.js';
import { SignInDto } from './dto/sign-in.dto.js';
import { Public } from './public.decorator.js';
import { SessionCookie } from './session-cookie.js';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: SessionCookie,
  ) {}

  @Public()
  @AuthRateLimited()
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
  @Get('current')
  current(@CurrentAuth() auth: AuthContext): AuthResponseDto {
    return toAuthResponse(auth.user, auth.session);
  }

  @ApiCookieAuth()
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
