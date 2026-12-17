import pg from 'pg';
import { inject } from 'vitest';

describe('PostgreSQL test container', () => {
  const client = new pg.Client({ connectionString: inject('databaseUrl') });

  beforeAll(async () => {
    await client.connect();
  });

  afterAll(async () => {
    await client.end();
  });

  it('accepts queries', async () => {
    const result = await client.query<{ ok: number }>('SELECT 1 AS ok');

    expect(result.rows[0]?.ok).toBe(1);
  });
});
