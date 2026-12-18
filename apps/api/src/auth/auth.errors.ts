import { DomainError } from '../common/errors/domain-error.js';

export class InvalidCredentialsError extends DomainError {
  readonly kind = 'unauthorized';
  readonly code = 'invalid-credentials';
  readonly title = 'Invalid credentials';

  constructor() {
    super('Email or password is incorrect.');
  }
}

export class InactiveUserError extends DomainError {
  readonly kind = 'forbidden';
  readonly code = 'user-inactive';
  readonly title = 'User is inactive';

  constructor() {
    super('Inactive users cannot create sessions.');
  }
}

export class SessionNotFoundError extends DomainError {
  readonly kind = 'not-found';
  readonly code = 'session-not-found';
  readonly title = 'Session not found';

  constructor(id: string) {
    super(`Session ${id} does not exist.`);
  }
}
