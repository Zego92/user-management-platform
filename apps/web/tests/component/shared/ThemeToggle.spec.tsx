import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/support/render';
import { signedIn } from '@tests/support/server';

describe('ThemeToggle', () => {
  it('switches the theme and remembers the choice', async () => {
    signedIn(null);
    const user = userEvent.setup();
    renderApp('/sign-in');

    await user.click(
      await screen.findByRole('button', { name: 'Switch to dark theme' }),
    );

    expect(window.localStorage.getItem('mui-mode')).toBe('dark');
    expect(document.documentElement).toHaveClass('dark');
    expect(
      screen.getByRole('button', { name: 'Switch to light theme' }),
    ).toBeInTheDocument();
  });
});
