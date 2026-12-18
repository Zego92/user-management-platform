import { DomainError } from '../common/errors/domain-error.js';

export class UserNotFoundError extends DomainError {
  readonly kind = 'not-found';
  readonly code = 'user-not-found';
  readonly title = 'User not found';

  constructor(id: string) {
    super(`User ${id} does not exist.`);
  }
}

export class EmailAlreadyTakenError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'email-already-taken';
  readonly title = 'Email already taken';

  constructor() {
    super('A user with this email already exists.');
  }
}

export class InactiveUserNameChangeError extends DomainError {
  readonly kind = 'unprocessable';
  readonly code = 'inactive-user-name-change';
  readonly title = 'Inactive user cannot be renamed';

  constructor() {
    super('First and last name cannot be changed while the user is inactive.');
  }
}

export class SelfModificationError extends DomainError {
  readonly kind = 'forbidden';
  readonly code = 'self-modification-forbidden';
  readonly title = 'Own account cannot be modified this way';

  constructor(action: 'deactivate' | 'delete') {
    super(`You cannot ${action} your own account.`);
  }
}

export class EmptyUpdateError extends DomainError {
  readonly kind = 'invalid';
  readonly code = 'empty-update';
  readonly title = 'Nothing to update';

  constructor() {
    super('The request contains no fields to update.');
  }
}
