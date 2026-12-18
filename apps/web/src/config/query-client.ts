import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/problem';
import { SESSION_KEY } from '@/api/session';

const MAX_RETRIES = 2;

export function createQueryClient(): QueryClient {
  const expireSessionOnUnauthorized = (error: Error) => {
    if (error instanceof ApiError && error.status === 401) {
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
