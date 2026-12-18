import { Navigate, type RouteObject } from 'react-router';
import { SignInPage } from '@/pages/SignInPage';
import { SignUpPage } from '@/pages/SignUpPage';
import { UsersPage } from '@/pages/UsersPage';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { RequireAuth, RequireGuest, RootRedirect } from '@/routes/guards';

export const routes: RouteObject[] = [
  { index: true, element: <RootRedirect /> },
  {
    element: <RequireGuest />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: 'sign-up', element: <SignUpPage /> },
          { path: 'sign-in', element: <SignInPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [{ path: 'users', element: <UsersPage /> }],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];
