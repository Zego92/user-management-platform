import {
  InactiveUserError,
  InvalidCredentialsError,
  SessionNotFoundError,
} from '@/auth/auth.errors.js';
import type { DomainError } from '@/common/errors/domain-error.js';
import { toProblemDetails } from '@/common/errors/problem-details.filter.js';
import {
  EmailAlreadyTakenError,
  EmptyUpdateError,
  InactiveUserNameChangeError,
  SelfModificationError,
  UserNotFoundError,
} from '@/users/users.errors.js';

const contract: { error: DomainError; status: number; code: string }[] = [
  { error: new EmptyUpdateError(), status: 400, code: 'empty-update' },
  {
    error: new InvalidCredentialsError(),
    status: 401,
    code: 'invalid-credentials',
  },
  { error: new InactiveUserError(), status: 403, code: 'user-inactive' },
  {
    error: new SelfModificationError('delete'),
    status: 403,
    code: 'self-modification-forbidden',
  },
  { error: new UserNotFoundError('u-1'), status: 404, code: 'user-not-found' },
  {
    error: new SessionNotFoundError('s-1'),
    status: 404,
    code: 'session-not-found',
  },
  {
    error: new EmailAlreadyTakenError(),
    status: 409,
    code: 'email-already-taken',
  },
  {
    error: new InactiveUserNameChangeError(),
    status: 422,
    code: 'inactive-user-name-change',
  },
];

describe('domain errors as HTTP problems', () => {
  it.each(contract)(
    '$error.name answers $status $code',
    ({ error, status, code }) => {
      expect(toProblemDetails(error, '/api/v1/x')).toEqual({
        type: `/problems/${code}`,
        title: error.title,
        status,
        detail: error.message,
        instance: '/api/v1/x',
      });
    },
  );

  it('gives every error a human-readable title and detail', () => {
    for (const { error } of contract) {
      expect(error.title.length).toBeGreaterThan(0);
      expect(error.message).toMatch(/\.$/);
      expect(error.name).toBe(error.constructor.name);
    }
  });
});
