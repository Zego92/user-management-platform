import type { AuthResponseDto, SignInDto, SignUpDto } from '@ump/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { SESSION_KEY } from '@/api/keys';
import {
  clearPrivateCache,
  endSession,
  startSession,
} from '@/api/private-cache';
import { unwrap } from '@/api/problem';

type Session = AuthResponseDto;

const SESSION_RECHECK_MS = 30_000;

async function fetchSession(signal: AbortSignal): Promise<Session | null> {
  const result = await api.GET('/api/v1/sessions/current', { signal });
  if (result.response.status === 401) return null;
  return unwrap(result);
}

export function useSession() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: async ({ signal }) => {
      const session = await fetchSession(signal);
      if (!session && !signal.aborted) clearPrivateCache(queryClient);
      return session;
    },
    staleTime: SESSION_RECHECK_MS,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SignInDto) =>
      unwrap(await api.POST('/api/v1/sessions', { body })),
    onSuccess: (session) => startSession(queryClient, session),
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SignUpDto) =>
      unwrap(await api.POST('/api/v1/auth/signup', { body })),
    onSuccess: (session) => startSession(queryClient, session),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.DELETE('/api/v1/sessions/current'));
    },
    onSuccess: () => endSession(queryClient),
  });
}
