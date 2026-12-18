import type { AuthResponseDto, SignInDto, SignUpDto } from '@ump/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { unwrap } from '@/api/problem';
import { USERS_KEY } from '@/api/users';

export const SESSION_KEY = ['session'] as const;

type Session = AuthResponseDto;

async function fetchSession(): Promise<Session | null> {
  const result = await api.GET('/api/v1/sessions/current');
  if (result.response.status === 401) return null;
  return unwrap(result);
}

export function useSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: fetchSession,
    staleTime: Infinity,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SignInDto) =>
      unwrap(await api.POST('/api/v1/sessions', { body })),
    onSuccess: (session) => queryClient.setQueryData(SESSION_KEY, session),
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SignUpDto) =>
      unwrap(await api.POST('/api/v1/auth/signup', { body })),
    onSuccess: (session) => queryClient.setQueryData(SESSION_KEY, session),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.DELETE('/api/v1/sessions/current'));
    },
    onSettled: () => {
      queryClient.removeQueries({ queryKey: USERS_KEY });
      queryClient.setQueryData(SESSION_KEY, null);
    },
  });
}
