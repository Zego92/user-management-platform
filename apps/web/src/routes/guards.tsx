import { Navigate, Outlet } from 'react-router';
import { useSession } from '@/api/session';
import { PageError, PageLoader } from '@/shared/PageState';

function useResolvedSession() {
  const session = useSession();
  if (session.isPending) return { state: 'loading' as const };
  if (session.isError) {
    return { state: 'error' as const, retry: () => void session.refetch() };
  }
  return { state: 'ready' as const, signedIn: session.data !== null };
}

export function RootRedirect() {
  const session = useResolvedSession();
  if (session.state === 'loading') return <PageLoader />;
  if (session.state === 'error') {
    return (
      <PageError
        message="Could not reach the server."
        onRetry={session.retry}
      />
    );
  }
  return <Navigate to={session.signedIn ? '/users' : '/sign-up'} replace />;
}

export function RequireAuth() {
  const session = useResolvedSession();
  if (session.state === 'loading') return <PageLoader />;
  if (session.state === 'error') {
    return (
      <PageError
        message="Could not reach the server."
        onRetry={session.retry}
      />
    );
  }
  return session.signedIn ? <Outlet /> : <Navigate to="/sign-in" replace />;
}

export function RequireGuest() {
  const session = useResolvedSession();
  if (session.state === 'loading') return <PageLoader />;
  if (session.state === 'error') {
    return (
      <PageError
        message="Could not reach the server."
        onRetry={session.retry}
      />
    );
  }
  return session.signedIn ? <Navigate to="/users" replace /> : <Outlet />;
}
