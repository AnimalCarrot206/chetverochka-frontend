import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { LoginPage } from '@/pages/login/ui/LoginPage';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { ThemeProvider } from '@/features/theme/model/ThemeProvider';

afterEach(() => {
  cleanup();
});

function renderLogin(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    user: null,
    role: null,
    status: null,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
    ...overrides,
  };
  render(
    <MemoryRouter initialEntries={['/login']}>
      <ThemeProvider>
        <AuthContext.Provider value={value}>
          <LoginPage />
        </AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>,
  );
  return value;
}

describe('LoginPage', () => {
  it('shows a clear ACCOUNT_PENDING message with waiting guidance', async () => {
    const user = userEvent.setup();
    const login = vi
      .fn<AuthContextValue['login']>()
      .mockRejectedValue(
        new ApiError(403, 'ACCOUNT_PENDING', 'Учётная запись ожидает одобрения администратора'),
      );
    renderLogin({ login });

    await user.type(screen.getByLabelText('Электронная почта'), 'pending@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'Secret-password-1');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText('Учётная запись ожидает одобрения')).toBeInTheDocument();
    expect(screen.getByText(/Дождитесь одобрения и попробуйте войти снова/i)).toBeInTheDocument();
  });

  it('offers resending the verification email for EMAIL_UNVERIFIED', async () => {
    const user = userEvent.setup();
    const login = vi
      .fn<AuthContextValue['login']>()
      .mockRejectedValue(
        new ApiError(403, 'EMAIL_UNVERIFIED', 'Подтвердите адрес электронной почты'),
      );
    renderLogin({ login });

    await user.type(screen.getByLabelText('Электронная почта'), 'unverified@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'Secret-password-1');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText('Подтвердите адрес электронной почты')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Отправить письмо повторно' })).toBeInTheDocument();
  });
});
