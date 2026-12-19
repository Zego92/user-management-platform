import type { QueryClient } from '@tanstack/react-query';
import { SESSION_KEY, USERS_KEY } from '@/api/keys';

export function clearPrivateCache(client: QueryClient): void {
  client.removeQueries({ queryKey: USERS_KEY });
  client.setQueryData(SESSION_KEY, null);
}
