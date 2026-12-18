import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppConfig } from '../../config/app-config.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowedOrigins: ReadonlySet<string>;

  constructor(config: AppConfig) {
    this.allowedOrigins = new Set(config.get('ALLOWED_ORIGINS'));
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    const origin = request.headers.origin;
    if (origin !== undefined) {
      if (this.allowedOrigins.has(origin)) return true;
      throw new ForbiddenException('Request origin is not allowed.');
    }

    if (request.headers['sec-fetch-site'] === 'cross-site') {
      throw new ForbiddenException('Cross-site requests are not allowed.');
    }
    return true;
  }
}
