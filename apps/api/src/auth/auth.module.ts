import { Module } from '@nestjs/common';
import { AppConfig } from '../config/app-config.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionCookie } from './session-cookie.js';
import { SessionGuard } from './session.guard.js';
import { SessionPolicy } from './session-policy.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsRepository } from './sessions.repository.js';

const MINUTE_MS = 60_000;

@Module({
  imports: [UsersModule],
  controllers: [AuthController, SessionsController],
  providers: [
    AuthService,
    SessionsRepository,
    SessionCookie,
    SessionGuard,
    {
      provide: SessionPolicy,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        new SessionPolicy({
          idleTtlMs: config.get('SESSION_IDLE_TTL_MINUTES') * MINUTE_MS,
          absoluteTtlMs:
            config.get('SESSION_ABSOLUTE_TTL_HOURS') * 60 * MINUTE_MS,
          renewalThresholdMs:
            config.get('SESSION_RENEWAL_THRESHOLD_MINUTES') * MINUTE_MS,
        }),
    },
  ],
  exports: [SessionGuard],
})
export class AuthModule {}
