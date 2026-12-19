import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserResponseDto } from '@ump/contracts';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/support/render';
import {
  aSession,
  aUser,
  problem,
  server,
  signedIn,
} from '@tests/support/server';

const me = aUser({
  firstName: 'Demo',
  lastName: 'Admin',
  email: 'admin@example.com',
});

function listing(pages: Record<number, UserResponseDto[]>, total: number) {
  const requested: number[] = [];
  server.use(
    http.get('*/api/v1/users', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'));
      requested.push(page);
      return HttpResponse.json({
        items: pages[page] ?? [],
        page,
        pageSize: 6,
        total,
        totalPages: Math.ceil(total / 6),
      });
    }),
  );
  return requested;
}

describe('users dashboard', () => {
  it('greets the user and lists the first page', async () => {
    signedIn(aSession(me));
    const others = Array.from({ length: 5 }, (_, i) =>
      aUser({ firstName: `User${i}` }),
    );
    listing({ 1: [me, ...others] }, 8);
    renderApp('/users');

    expect(
      await screen.findByRole('heading', { name: 'Hello, Demo' }),
    ).toBeInTheDocument();
    expect(await screen.findAllByRole('row')).toHaveLength(7);
    expect(screen.getByText('Showing 1–6 of 8')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Delete Demo Admin' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Delete User0 Lovelace' }),
    ).toBeEnabled();
  });

  it('pages through users and keeps the page in the URL', async () => {
    signedIn(aSession(me));
    const requested = listing(
      { 1: [me], 2: [aUser({ firstName: 'Second' })] },
      7,
    );
    const user = userEvent.setup();
    const { router } = renderApp('/users');

    await user.click(
      await screen.findByRole('button', { name: 'Go to page 2' }),
    );

    expect(await screen.findByText('Second Lovelace')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(requested).toEqual([1, 2]);

    await user.click(screen.getByRole('button', { name: 'page 2' }));
    await router.navigate(-1);

    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(
      await screen.findByRole('button', { name: 'Delete Demo Admin' }),
    ).toBeInTheDocument();
  });

  it('replaces stale rows with an error when a page fails, then retries', async () => {
    signedIn(aSession(me));
    let failSecondPage = true;
    server.use(
      http.get('*/api/v1/users', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'));
        if (page === 2 && failSecondPage) {
          return problem(500, 'internal', 'Server error.');
        }
        return HttpResponse.json({
          items: page === 1 ? [me] : [aUser({ firstName: 'Second' })],
          page,
          pageSize: 6,
          total: 7,
          totalPages: 2,
        });
      }),
    );
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(
      await screen.findByRole('button', { name: 'Go to page 2' }),
    );

    expect(
      await screen.findByText('Could not load users.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Demo Admin (you)')).not.toBeInTheDocument();

    failSecondPage = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Second Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Showing 7–7 of 7')).toBeInTheDocument();
  });

  it('shows progress while the next page loads and keeps counts consistent', async () => {
    signedIn(aSession(me));
    server.use(
      http.get('*/api/v1/users', async ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'));
        if (page === 2) await delay(300);
        return HttpResponse.json({
          items: page === 1 ? [me] : [aUser({ firstName: 'Second' })],
          page,
          pageSize: 6,
          total: 7,
          totalPages: 2,
        });
      }),
    );
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(
      await screen.findByRole('button', { name: 'Go to page 2' }),
    );

    expect(
      await screen.findByRole('progressbar', { name: 'Loading users' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Showing 1–1 of 7')).toBeInTheDocument();
    expect(await screen.findByText('Second Lovelace')).toBeInTheDocument();
    expect(
      screen.queryByRole('progressbar', { name: 'Loading users' }),
    ).not.toBeInTheDocument();
  });

  it('falls back to the last page when the requested one no longer exists', async () => {
    signedIn(aSession(me));
    listing({ 2: [aUser({ firstName: 'Last' })] }, 7);
    const { router } = renderApp('/users?page=5');

    expect(await screen.findByText('Last Lovelace')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
  });

  it('validates and creates a user', async () => {
    signedIn(aSession(me));
    listing({ 1: [me] }, 1);
    let body: unknown;
    server.use(
      http.post('*/api/v1/users', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          aUser({ firstName: 'New', lastName: 'Person' }),
          {
            status: 201,
          },
        );
      }),
    );
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add user' });
    await user.click(
      within(dialog).getByRole('button', { name: 'Create user' }),
    );
    expect(
      await within(dialog).findByText('Email is required.'),
    ).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Email'), 'new@example.com');
    await user.type(within(dialog).getByLabelText('First name'), 'New');
    await user.type(within(dialog).getByLabelText('Last name'), 'Person');
    await user.type(
      within(dialog).getByLabelText('Initial password'),
      'Initial123!',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Create user' }),
    );

    expect(
      await screen.findByText('New Person was created.'),
    ).toBeInTheDocument();
    expect(body).toEqual({
      email: 'new@example.com',
      firstName: 'New',
      lastName: 'Person',
      status: 'ACTIVE',
      password: 'Initial123!',
    });
  });

  it('shows server-side field errors in the form', async () => {
    signedIn(aSession(me));
    listing({ 1: [me] }, 1);
    server.use(
      http.post('*/api/v1/users', () =>
        problem(400, 'validation-error', 'Request validation failed.', {
          errors: [{ field: 'email', messages: ['email must be an email'] }],
        }),
      ),
    );
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Email'), 'odd@example.com');
    await user.type(within(dialog).getByLabelText('First name'), 'Odd');
    await user.type(within(dialog).getByLabelText('Last name'), 'Case');
    await user.type(
      within(dialog).getByLabelText('Initial password'),
      'Initial123!',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Create user' }),
    );

    expect(
      await within(dialog).findByText('email must be an email'),
    ).toBeInTheDocument();
  });

  it('locks names of inactive users and sends only changed fields', async () => {
    const inactive = aUser({
      firstName: 'Ina',
      lastName: 'Ctive',
      status: 'INACTIVE',
    });
    signedIn(aSession(me));
    listing({ 1: [me, inactive] }, 2);
    let changes: unknown;
    server.use(
      http.patch('*/api/v1/users/:id', async ({ request }) => {
        changes = await request.json();
        return HttpResponse.json({ ...inactive, status: 'ACTIVE' });
      }),
    );
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(
      await screen.findByRole('button', { name: 'Edit Ina Ctive' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Edit Ina Ctive',
    });
    expect(within(dialog).getByLabelText('First name')).toBeDisabled();
    expect(within(dialog).getByLabelText('Last name')).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    ).toBeDisabled();

    await user.click(within(dialog).getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Active' }));
    await user.click(
      within(dialog).getByRole('button', { name: 'Save changes' }),
    );

    expect(
      await screen.findByText('Ina Ctive was updated.'),
    ).toBeInTheDocument();
    expect(changes).toEqual({ status: 'ACTIVE' });
  });

  it('does not offer deactivating yourself', async () => {
    signedIn(aSession(me));
    listing({ 1: [me] }, 1);
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(
      await screen.findByRole('button', { name: 'Edit Demo Admin' }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('You cannot deactivate your own account.'),
    ).toBeInTheDocument();
  });

  it('deletes a user after confirmation', async () => {
    const victim = aUser({
      firstName: 'Gone',
      lastName: 'Soon',
      email: 'gone@example.com',
    });
    signedIn(aSession(me));
    listing({ 1: [me, victim] }, 2);
    let deleted: string | undefined;
    server.use(
      http.delete('*/api/v1/users/:id', ({ params }) => {
        deleted = String(params['id']);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/users');

    await user.click(
      await screen.findByRole('button', { name: 'Delete Gone Soon' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete Gone Soon?',
    });
    expect(within(dialog).getByText(/gone@example.com/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(
      await screen.findByText('Gone Soon was deleted.'),
    ).toBeInTheDocument();
    expect(deleted).toBe(victim.id);
  });

  it('returns to sign-in when the session expires', async () => {
    signedIn(aSession(me));
    server.use(
      http.get('*/api/v1/users', () =>
        problem(401, 'unauthorized', 'Authentication required.'),
      ),
    );
    const { router } = renderApp('/users');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/sign-in'),
    );
  });
});
