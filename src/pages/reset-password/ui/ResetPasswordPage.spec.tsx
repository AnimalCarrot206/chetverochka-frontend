import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/features/theme/model/ThemeProvider';
import { ResetPasswordPage } from './ResetPasswordPage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

function renderResetPage() {
  render(
    <MemoryRouter initialEntries={['/reset-password']}>
      <ThemeProvider>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/login" element={<div>Страница входа</div>} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('ResetPasswordPage', () => {
  it('removes the token fragment before submitting and navigates to login on success', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/reset-password#token=reset-token-1');
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
    let hashAtRequest: string | null = null;

    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      hashAtRequest = window.location.hash;
      expect(input).toBe('/api/auth/reset-password');
      expect(init?.method).toBe('POST');
      expect(init?.body).toBe(
        JSON.stringify({ token: 'reset-token-1', newPassword: 'New-Password-123' }),
      );
      return Promise.resolve(
        new Response(JSON.stringify({ data: { ok: true } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    renderResetPage();

    expect(replaceStateSpy).toHaveBeenCalled();
    expect(window.location.hash).toBe('');

    await user.type(screen.getByLabelText('Новый пароль'), 'short');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    expect(
      await screen.findByText('Пароль должен содержать не менее 12 символов'),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Новый пароль'));
    await user.type(screen.getByLabelText('Новый пароль'), 'New-Password-123');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));

    expect(await screen.findByText('Страница входа')).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(hashAtRequest).toBe('');
  });

  it('shows an error state when the token is missing', () => {
    window.history.replaceState(null, '', '/reset-password');
    renderResetPage();
    expect(screen.getByText('Ссылка недействительна')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сохранить пароль' })).toBeDisabled();
  });
});
