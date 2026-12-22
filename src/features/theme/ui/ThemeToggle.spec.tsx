import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../model/theme';
import { ThemeProvider } from '../model/ThemeProvider';
import { ThemeToggle } from './ThemeToggle';

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = '';
});

afterEach(() => {
  cleanup();
});

describe('ThemeToggle', () => {
  it('uses system theme by default and stores only the selected theme', async () => {
    const user = userEvent.setup();
    renderToggle();

    const button = screen.getByRole('button', { name: /Тема оформления: Системная/ });
    await user.click(button);
    await user.click(screen.getByRole('menuitemradio', { name: 'Тёмная' }));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: /Тема оформления: Тёмная/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Тема оформления: Тёмная/ }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Светлая' }));

    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
