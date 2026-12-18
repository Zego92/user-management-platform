import type TestAgent from 'supertest/lib/agent.js';
import { DEFAULT_PASSWORD } from '@tests/factories/user.factory.js';
import { WEB_ORIGIN } from './test-app.js';

export interface SignedIn {
  cookie: string;
  sessionId: string;
}

export function sessionCookie(
  setCookie: string[] | string | undefined,
): string {
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
  const sid = cookies.find((value) => value.startsWith('sid='));
  if (!sid) throw new Error('Response did not set a session cookie.');
  return sid.split(';')[0] ?? '';
}

export async function signIn(
  http: TestAgent,
  email: string,
  password = DEFAULT_PASSWORD,
): Promise<SignedIn> {
  const response = await http
    .post('/api/v1/sessions')
    .set('Origin', WEB_ORIGIN)
    .send({ email, password })
    .expect(201);
  return {
    cookie: sessionCookie(response.headers['set-cookie']),
    sessionId: (response.body as { session: { id: string } }).session.id,
  };
}
