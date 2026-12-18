import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { AuthResponseDto, UserResponseDto } from '@ump/contracts';

export const server = setupServer();

export function aUser(
  overrides: Partial<UserResponseDto> = {},
): UserResponseDto {
  return {
    id: crypto.randomUUID(),
    email: 'ada@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    status: 'ACTIVE',
    loginsCounter: 3,
    createdAt: '2026-01-05T09:00:00.000Z',
    updatedAt: '2026-02-01T09:00:00.000Z',
    ...overrides,
  };
}

export function aSession(user: UserResponseDto = aUser()): AuthResponseDto {
  return {
    user,
    session: {
      id: crypto.randomUUID(),
      createdAt: '2026-12-18T09:00:00.000Z',
      expiresAt: '2026-12-19T09:00:00.000Z',
    },
  };
}

export function problem(
  status: number,
  code: string,
  detail: string,
  extra = {},
) {
  return HttpResponse.json(
    { type: `/problems/${code}`, title: code, status, detail, ...extra },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}

export function signedIn(session: AuthResponseDto | null) {
  server.use(
    http.get('*/api/v1/sessions/current', () =>
      session
        ? HttpResponse.json(session)
        : problem(401, 'unauthorized', 'Authentication required.'),
    ),
  );
}
