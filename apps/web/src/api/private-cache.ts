import type { QueryClient } from '@tanstack/react-query';
import type { AuthResponseDto } from '@ump/contracts';
import { SESSION_KEY, USERS_KEY } from '@/api/keys';

export function clearPrivateCache(client: QueryClient): void {
  client.removeQueries({ queryKey: USERS_KEY });
  client.setQueryData(SESSION_KEY, null);
}

export async function startSession(
  client: QueryClient,
  session: AuthResponseDto,
): Promise<void> {
  await client.cancelQueries({ queryKey: SESSION_KEY });
  client.setQueryData(SESSION_KEY, session);
}

export async function endSession(client: QueryClient): Promise<void> {
  await client.cancelQueries({ queryKey: SESSION_KEY });
  clearPrivateCache(client);
}
