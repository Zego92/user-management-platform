import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { AppConfig } from '@/config/app-config.js';
import { OriginGuard } from '@/common/security/origin.guard.js';

const guard = new OriginGuard({
  get: () => ['http://localhost:5173'],
} as unknown as AppConfig);

function context(
  method: string,
  headers: Record<string, string> = {},
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ method, headers }) }),
  } as unknown as ExecutionContext;
}

describe('OriginGuard', () => {
  it('lets safe methods through from anywhere', () => {
    expect(
      guard.canActivate(context('GET', { origin: 'https://evil.example' })),
    ).toBe(true);
  });

  it('accepts mutations from an allowed origin', () => {
    expect(
      guard.canActivate(context('POST', { origin: 'http://localhost:5173' })),
    ).toBe(true);
  });

  it('rejects mutations from other origins', () => {
    expect(() =>
      guard.canActivate(context('PATCH', { origin: 'https://evil.example' })),
    ).toThrow(ForbiddenException);
  });

  it('rejects cross-site requests that omit the Origin header', () => {
    expect(() =>
      guard.canActivate(context('DELETE', { 'sec-fetch-site': 'cross-site' })),
    ).toThrow(ForbiddenException);
  });

  it('accepts non-browser clients without browser headers', () => {
    expect(guard.canActivate(context('POST'))).toBe(true);
  });
});
