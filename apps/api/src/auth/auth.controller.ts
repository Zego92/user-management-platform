import { Body, Controller, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiProblems } from '@/common/errors/api-problems.decorator.js';
import { AuthRateLimited } from '@/common/security/auth-rate-limit.js';
import { AuthService } from './auth.service.js';
import { AuthResponseDto, toAuthResponse } from './dto/auth-response.dto.js';
import { SignUpDto } from './dto/sign-up.dto.js';
import { Public } from './public.decorator.js';
import { SessionCookie } from './session-cookie.js';

@ApiProblems(429, 500)
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: SessionCookie,
  ) {}

  @Public()
  @AuthRateLimited()
  @ApiOperation({ summary: 'Sign up and start a session' })
  @ApiProblems(400, 403, 409)
  @Post('signup')
  async signUp(
    @Body() dto: SignUpDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const { user, session, token } = await this.auth.signUp(dto);
    this.cookie.write(response, token, session.expiresAt);
    return toAuthResponse(user, session);
  }
}
