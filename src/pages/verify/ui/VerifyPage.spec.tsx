import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/features/theme/model/ThemeProvider';
import { VerifyPage } from './VerifyPage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('VerifyPage', () => {
  it('reads the token from location.hash, removes the fragment before POST and verifies', async () => {
    window.history.replaceState(null, '', '/verify#token=verify-token-1');
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
    let hashAtRequest: string | null = null;

    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      hashAtRequest = window.location.hash;
      expect(input).toBe('/api/auth/verify');
      expect(init?.method).toBe('POST');
      expect(init?.body).toBe(JSON.stringify({ token: 'verify-token-1' }));
      return Promise.resolve(
        new Response(JSON.stringify({ data: { status: 'ACTIVE' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <ThemeProvider>
          <VerifyPage />
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Почта подтверждена. Аккаунт активирован.')).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(replaceStateSpy).toHaveBeenCalled();
    expect(hashAtRequest).toBe('');
    expect(window.location.hash).toBe('');
  });

  it('offers resend when the link has no token', () => {
    window.history.replaceState(null, '', '/verify');
    render(
      <MemoryRouter initialEntries={['/verify']}>
        <ThemeProvider>
          <VerifyPage />
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Не удалось подтвердить почту')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Отправить письмо повторно' })).toBeInTheDocument();
  });
});
