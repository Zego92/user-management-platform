import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthService } from '@/auth/auth.service.js';
import type { SessionCookie } from '@/auth/session-cookie.js';
import { SessionGuard } from '@/auth/session.guard.js';

function setup({
  isPublic = false,
  token = 'token' as string | null,
  auth = null as unknown,
} = {}) {
  const request: Record<string, unknown> = {};
  const response = {};
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(isPublic) };
  const authService = { authenticate: vi.fn().mockResolvedValue(auth) };
  const cookie = {
    read: vi.fn().mockReturnValue(token ?? undefined),
    clear: vi.fn(),
  };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  const guard = new SessionGuard(
    reflector as unknown as Reflector,
    authService as unknown as AuthService,
    cookie as unknown as SessionCookie,
  );
  return { guard, context, request, response, authService, cookie };
}

describe('SessionGuard', () => {
  it('skips public routes without reading the cookie', async () => {
    const { guard, context, cookie } = setup({ isPublic: true });

    expect(await guard.canActivate(context)).toBe(true);
    expect(cookie.read).not.toHaveBeenCalled();
  });

  it('rejects requests without a session cookie', async () => {
    const { guard, context, authService, cookie } = setup({ token: null });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(authService.authenticate).not.toHaveBeenCalled();
    expect(cookie.clear).not.toHaveBeenCalled();
  });

  it('rejects and clears an invalid session cookie', async () => {
    const { guard, context, response, cookie } = setup();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(cookie.clear).toHaveBeenCalledWith(response);
  });

  it('attaches the authenticated context to the request', async () => {
    const auth = { user: { id: 'u' }, session: { id: 's' } };
    const { guard, context, request } = setup({ auth });

    expect(await guard.canActivate(context)).toBe(true);
    expect(request['auth']).toBe(auth);
  });
});
