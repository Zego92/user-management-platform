import { describe, expect, it } from 'vitest';
import { SESSION_KEY, USERS_KEY } from '@/api/keys';
import { ApiError } from '@/api/problem';
import { createQueryClient } from '@/config/query-client';

function signedInClient() {
  const client = createQueryClient();
  client.setQueryData(SESSION_KEY, { user: { id: 'me' } });
  client.setQueryData([...USERS_KEY, 1], { items: [{ id: 'someone' }] });
  return client;
}

const rejectWith = (status: number) => () =>
  Promise.reject(new ApiError(status, undefined));

describe('createQueryClient', () => {
  it('forgets the session and every cached user on a 401 from a query', async () => {
    const client = signedInClient();

    await expect(
      client.query({ queryKey: ['any'], queryFn: rejectWith(401) }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(client.getQueryData(SESSION_KEY)).toBeNull();
    expect(client.getQueryData([...USERS_KEY, 1])).toBeUndefined();
  });

  it('does the same on a 401 from a mutation', async () => {
    const client = signedInClient();
    const mutation = client
      .getMutationCache()
      .build(client, { mutationFn: rejectWith(401) });

    await expect(mutation.execute(undefined)).rejects.toBeInstanceOf(ApiError);

    expect(client.getQueryData(SESSION_KEY)).toBeNull();
    expect(client.getQueryData([...USERS_KEY, 1])).toBeUndefined();
  });

  it('keeps the cache on other errors', async () => {
    const client = signedInClient();

    await expect(
      client.query({ queryKey: ['any'], queryFn: rejectWith(500) }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(client.getQueryData(SESSION_KEY)).not.toBeNull();
    expect(client.getQueryData([...USERS_KEY, 1])).toBeDefined();
  });
});
