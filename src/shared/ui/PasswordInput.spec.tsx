import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PasswordInput } from './PasswordInput';

afterEach(() => {
  cleanup();
});

describe('PasswordInput', () => {
  it('toggles the input type between password and text', async () => {
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="password">Пароль</label>
        <PasswordInput id="password" />
      </>,
    );

    const input = screen.getByLabelText('Пароль');
    const toggle = screen.getByRole('button', { name: 'Показать пароль' });

    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('type', 'button');

    await user.type(input, 'Secret-Password-1');
    await user.click(toggle);

    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('Secret-Password-1');
    expect(screen.getByRole('button', { name: 'Скрыть пароль' })).toBe(toggle);

    await user.click(toggle);

    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('Secret-Password-1');
    expect(screen.getByRole('button', { name: 'Показать пароль' })).toBe(toggle);
  });

  it('keeps the password out of storage and URL when toggling visibility', async () => {
    const user = userEvent.setup();
    render(<PasswordInput aria-label="Пароль" />);

    const input = screen.getByLabelText('Пароль');
    await user.type(input, 'Secret-Password-1');
    await user.click(screen.getByRole('button', { name: 'Показать пароль' }));

    expect(window.localStorage.length).toBe(0);
    expect(window.location.href).not.toContain('Secret-Password-1');
  });
});
