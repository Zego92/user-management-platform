import { describe, expect, it } from 'vitest';
import { ApiError, unwrap } from '@/api/problem';

const response = (status: number) => new Response(null, { status });

describe('unwrap', () => {
  it('returns data for successful responses', () => {
    expect(unwrap({ data: { ok: true }, response: response(200) })).toEqual({
      ok: true,
    });
  });

  it('turns problem details into a typed ApiError', () => {
    const problem = {
      type: '/problems/user-inactive',
      title: 'User is inactive',
      status: 403,
      detail: 'Inactive users cannot create sessions.',
    };

    let error: unknown;
    try {
      unwrap({ error: problem, response: response(403) });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 403,
      code: 'user-inactive',
      message: 'Inactive users cannot create sessions.',
    });
  });

  it('falls back to a generic message for non-problem errors', () => {
    expect(() => unwrap({ error: 'boom', response: response(502) })).toThrow(
      'Request failed with status 502.',
    );
  });
});
