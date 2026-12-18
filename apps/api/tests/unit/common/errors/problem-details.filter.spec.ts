import {
  ArgumentsHost,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { DomainError } from '@/common/errors/domain-error.js';
import {
  ProblemDetailsFilter,
  toProblemDetails,
} from '@/common/errors/problem-details.filter.js';
import { validationExceptionFactory } from '@/common/errors/validation-failed.exception.js';

class SampleConflict extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'sample-conflict';
  readonly title = 'Sample conflict';
}

describe('toProblemDetails', () => {
  it('maps domain errors to typed problems with their status', () => {
    expect(
      toProblemDetails(new SampleConflict('Already there.'), '/api/v1/x'),
    ).toEqual({
      type: '/problems/sample-conflict',
      title: 'Sample conflict',
      status: HttpStatus.CONFLICT,
      detail: 'Already there.',
      instance: '/api/v1/x',
    });
  });

  it('lists nested validation errors per field', () => {
    const exception = validationExceptionFactory([
      {
        property: 'email',
        constraints: { isEmail: 'email must be an email' },
        children: [],
      },
      {
        property: 'address',
        children: [
          {
            property: 'city',
            constraints: { isString: 'city must be a string' },
          },
        ],
      },
    ]);

    expect(toProblemDetails(exception, '/x')).toMatchObject({
      type: '/problems/validation-error',
      status: 400,
      errors: [
        { field: 'email', messages: ['email must be an email'] },
        { field: 'address.city', messages: ['city must be a string'] },
      ],
    });
  });

  it('keeps framework HTTP errors as about:blank problems', () => {
    expect(
      toProblemDetails(new NotFoundException('Nope.'), '/x'),
    ).toMatchObject({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Nope.',
    });
    expect(toProblemDetails(new ThrottlerException(), '/x')).toMatchObject({
      status: 429,
      title: 'Too Many Requests',
    });
    expect(
      toProblemDetails(new ForbiddenException(['a', 'b']), '/x').detail,
    ).toBe('a; b');
  });

  it('hides internals of unexpected errors', () => {
    expect(toProblemDetails(new Error('db password leaked'), '/x')).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      detail: 'An unexpected error occurred.',
      instance: '/x',
    });
  });
});

describe('ProblemDetailsFilter', () => {
  it('writes problem+json with the mapped status', () => {
    const json = vi.fn();
    const type = vi.fn(() => ({ json }));
    const status = vi.fn(() => ({ type }));
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ originalUrl: '/api/v1/users' }),
        getResponse: () => ({ status }),
      }),
    } as unknown as ArgumentsHost;

    new ProblemDetailsFilter().catch(new SampleConflict('x'), host);

    expect(status).toHaveBeenCalledWith(409);
    expect(type).toHaveBeenCalledWith('application/problem+json');
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ instance: '/api/v1/users' }),
    );
  });
});
