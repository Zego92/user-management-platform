import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { SESSION_KEY, USERS_KEY } from '@/api/keys';
import { ApiError } from '@/api/problem';

const MAX_RETRIES = 2;

export function createQueryClient(): QueryClient {
  const expireSessionOnUnauthorized = (error: Error) => {
    if (error instanceof ApiError && error.status === 401) {
      client.removeQueries({ queryKey: USERS_KEY });
      client.setQueryData(SESSION_KEY, null);
    }
  };

  const client = new QueryClient({
    queryCache: new QueryCache({ onError: expireSessionOnUnauthorized }),
    mutationCache: new MutationCache({ onError: expireSessionOnUnauthorized }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: (failures, error) =>
          !(error instanceof ApiError) && failures < MAX_RETRIES,
      },
    },
  });
  return client;
}
