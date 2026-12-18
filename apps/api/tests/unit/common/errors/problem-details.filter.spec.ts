import {
  ArgumentsHost,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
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

  it('omits detail when an HTTP error carries no message and names unknown statuses generically', () => {
    expect(
      toProblemDetails(new HttpException({ reason: 'internal' }, 499), '/x'),
    ).toStrictEqual({
      type: 'about:blank',
      title: 'Error',
      status: 499,
      instance: '/x',
    });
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

function httpHost() {
  const json = vi.fn();
  const type = vi.fn(() => ({ json }));
  const status = vi.fn(() => ({ type }));
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: '/api/v1/users' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, type, json };
}

describe('ProblemDetailsFilter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes problem+json with the mapped status', () => {
    const { host, status, type, json } = httpHost();

    new ProblemDetailsFilter().catch(new SampleConflict('x'), host);

    expect(status).toHaveBeenCalledWith(409);
    expect(type).toHaveBeenCalledWith('application/problem+json');
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ instance: '/api/v1/users' }),
    );
  });

  it('logs server errors with their cause and keeps client errors out of the log', () => {
    const log = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    const failure = new Error('db password leaked');

    new ProblemDetailsFilter().catch(new SampleConflict('x'), httpHost().host);
    expect(log).not.toHaveBeenCalled();

    const { host, status, json } = httpHost();
    new ProblemDetailsFilter().catch(failure, host);
    expect(log).toHaveBeenCalledWith(failure);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ detail: 'An unexpected error occurred.' }),
    );
  });
});
