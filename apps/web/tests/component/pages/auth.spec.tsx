import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { USERS_KEY } from '@/api/keys';
import { renderApp } from '@tests/support/render';
import {
  aSession,
  aUser,
  problem,
  server,
  signedIn,
} from '@tests/support/server';

const emptyPage = { items: [], page: 1, pageSize: 6, total: 0, totalPages: 0 };

function usersListAvailable() {
  server.use(http.get('*/api/v1/users', () => HttpResponse.json(emptyPage)));
}

function holdNextSessionCheck(answer: () => Response) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(
      '*/api/v1/sessions/current',
      async () => {
        await released;
        return answer();
      },
      { once: true },
    ),
  );
  return release;
}

async function focusAfterSessionGoesStale(run: () => Promise<void>) {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(Date.now() + 31_000);
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await run();
  } finally {
    vi.useRealTimers();
    focusManager.setFocused(undefined);
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe('authentication pages', () => {
  it('shows the sign-up page by default when there is no session', async () => {
    signedIn(null);
    const { router } = renderApp('/');

    expect(
      await screen.findByRole('heading', { name: 'Create your account' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/sign-up');
  });

  it('moves between sign-up and sign-in', async () => {
    signedIn(null);
    const user = userEvent.setup();
    renderApp('/sign-up');

    await user.click(await screen.findByRole('link', { name: 'Sign in' }));
    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Create an account' }));
    expect(
      await screen.findByRole('heading', { name: 'Create your account' }),
    ).toBeInTheDocument();
  });

  it('checks that both passwords match before calling the API', async () => {
    signedIn(null);
    let requests = 0;
    server.use(
      http.post('*/api/v1/auth/signup', () => {
        requests += 1;
        return HttpResponse.json(aSession(), { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/sign-up');

    await user.type(await screen.findByLabelText('Email'), 'grace@example.com');
    await user.type(screen.getByLabelText('First name'), 'Grace');
    await user.type(screen.getByLabelText('Last name'), 'Hopper');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.type(screen.getByLabelText('Confirm password'), 'Password124!');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(
      await screen.findByText('Passwords do not match.'),
    ).toBeInTheDocument();
    expect(requests).toBe(0);
  });

  it('signs up, sends no confirmation field and opens the dashboard', async () => {
    signedIn(null);
    usersListAvailable();
    let body: unknown;
    server.use(
      http.post('*/api/v1/auth/signup', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          aSession(aUser({ firstName: 'Grace', email: 'grace@example.com' })),
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    const { router } = renderApp('/sign-up');

    await user.type(await screen.findByLabelText('Email'), 'grace@example.com');
    await user.type(screen.getByLabelText('First name'), 'Grace');
    await user.type(screen.getByLabelText('Last name'), 'Hopper');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.type(screen.getByLabelText('Confirm password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(
      await screen.findByRole('heading', { name: 'Hello, Grace' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/users');
    expect(body).toEqual({
      email: 'grace@example.com',
      firstName: 'Grace',
      lastName: 'Hopper',
      password: 'Password123!',
    });
  });

  it('maps a taken email to the email field', async () => {
    signedIn(null);
    server.use(
      http.post('*/api/v1/auth/signup', () =>
        problem(
          409,
          'email-already-taken',
          'A user with this email already exists.',
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp('/sign-up');

    await user.type(await screen.findByLabelText('Email'), 'taken@example.com');
    await user.type(screen.getByLabelText('First name'), 'Grace');
    await user.type(screen.getByLabelText('Last name'), 'Hopper');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.type(screen.getByLabelText('Confirm password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(
      await screen.findByText('A user with this email already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it.each([
    [401, 'invalid-credentials', 'Email or password is incorrect.'],
    [403, 'user-inactive', 'Inactive users cannot create sessions.'],
  ])('explains a failed sign-in (%i)', async (status, code, detail) => {
    signedIn(null);
    server.use(
      http.post('*/api/v1/sessions', () => problem(status, code, detail)),
    );
    const user = userEvent.setup();
    renderApp('/sign-in');

    await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'whatever1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(detail);
  });

  it('sends signed-in users away from the guest pages', async () => {
    signedIn(aSession());
    usersListAvailable();
    const { router } = renderApp('/sign-in');

    await waitFor(() => expect(router.state.location.pathname).toBe('/users'));
  });

  it('protects the dashboard and logs out to the sign-in page', async () => {
    signedIn(null);
    const guest = renderApp('/users');
    await waitFor(() =>
      expect(guest.router.state.location.pathname).toBe('/sign-in'),
    );
    guest.unmount();

    signedIn(aSession());
    usersListAvailable();
    let signedOut = false;
    server.use(
      http.delete('*/api/v1/sessions/current', () => {
        signedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    const member = renderApp('/users');

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(
      await screen.findByRole('heading', { name: 'Sign in' }),
    ).toBeInTheDocument();
    expect(member.router.state.location.pathname).toBe('/sign-in');
    expect(signedOut).toBe(true);
  });

  it('stays signed in and says so when the server fails to log out', async () => {
    signedIn(aSession());
    usersListAvailable();
    server.use(
      http.delete('*/api/v1/sessions/current', () =>
        problem(500, 'internal', 'Server error.'),
      ),
    );
    const user = userEvent.setup();
    const { router } = renderApp('/users');

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not log out. Try again.',
    );
    expect(router.state.location.pathname).toBe('/users');
    expect(
      screen.getByRole('heading', { name: 'Hello, Ada' }),
    ).toBeInTheDocument();
  });

  it('rechecks the session on focus and forgets cached users once it has ended', async () => {
    signedIn(aSession());
    server.use(
      http.get('*/api/v1/users', () =>
        HttpResponse.json({
          ...emptyPage,
          items: [aUser({ firstName: 'Grace' })],
          total: 1,
          totalPages: 1,
        }),
      ),
    );
    const { router, queryClient } = renderApp('/users');
    expect(
      await screen.findByRole('button', { name: 'Delete Grace Lovelace' }),
    ).toBeInTheDocument();

    signedIn(null);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 31_000);
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/sign-in'),
      );
      expect(
        queryClient.getQueryCache().findAll({ queryKey: USERS_KEY }),
      ).toEqual([]);
    } finally {
      vi.useRealTimers();
      focusManager.setFocused(undefined);
    }
  });

  it('keeps a fresh sign-in when an older session check answers 401 late', async () => {
    signedIn(null);
    usersListAvailable();
    const user = userEvent.setup();
    const { router } = renderApp('/sign-in');
    await user.type(await screen.findByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'whatever1');
    const release = holdNextSessionCheck(() =>
      problem(401, 'unauthorized', 'Authentication required.'),
    );
    server.use(
      http.post('*/api/v1/sessions', () => HttpResponse.json(aSession())),
    );

    await focusAfterSessionGoesStale(async () => {
      await user.click(screen.getByRole('button', { name: 'Sign in' }));
      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/users'),
      );
      release();
      await settle();
    });

    expect(router.state.location.pathname).toBe('/users');
    expect(
      screen.getByRole('heading', { name: 'Hello, Ada' }),
    ).toBeInTheDocument();
  });

  it('stays signed out when an older session check answers 200 late', async () => {
    signedIn(aSession());
    usersListAvailable();
    server.use(
      http.delete(
        '*/api/v1/sessions/current',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const user = userEvent.setup();
    const { router } = renderApp('/users');
    const logOut = await screen.findByRole('button', { name: 'Log out' });
    const release = holdNextSessionCheck(() => HttpResponse.json(aSession()));

    await focusAfterSessionGoesStale(async () => {
      await user.click(logOut);
      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/sign-in'),
      );
      release();
      await settle();
    });

    expect(router.state.location.pathname).toBe('/sign-in');
  });
});
