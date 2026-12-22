import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ChangePasswordRequest,
  PasswordChangedResponse,
  UpdateProfileRequest,
  UserResponse,
} from '@/entities/user/api/userApi';
import type { User } from '@/entities/user/model/types';
import { ApiError } from '@/shared/api/client';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { ProfilePage } from './ProfilePage';

const apiMocks = vi.hoisted(() => ({
  getMe: vi.fn<() => Promise<UserResponse>>(),
  updateMe: vi.fn<(body: UpdateProfileRequest) => Promise<UserResponse>>(),
  changePassword: vi.fn<(body: ChangePasswordRequest) => Promise<PasswordChangedResponse>>(),
}));

vi.mock('@/entities/user/api/userApi', () => apiMocks);

const baseUser: User = {
  id: 'user-1',
  email: 'organizer@example.com',
  fullName: 'Анна Организатор',
  phone: '+7 900 000-00-00',
  role: 'ORGANIZER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 3,
  supplier: null,
};

function renderProfile(overrides: Partial<AuthContextValue> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const value: AuthContextValue = {
    user: baseUser,
    role: baseUser.role,
    status: baseUser.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
    ...overrides,
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/profile']}>
        <AuthContext.Provider value={value}>
          <ProfilePage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return value;
}

beforeEach(() => {
  apiMocks.getMe.mockReset();
  apiMocks.updateMe.mockReset();
  apiMocks.changePassword.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('ProfilePage', () => {
  it('keeps the entered values on 409 and offers refreshing the data', async () => {
    const user = userEvent.setup();
    apiMocks.updateMe.mockRejectedValue(
      new ApiError(409, 'VERSION_CONFLICT', 'Данные уже изменены, обновите страницу'),
    );
    const updateUser = vi.fn<AuthContextValue['updateUser']>();
    renderProfile({ updateUser });

    const fullNameInput = screen.getByLabelText('Имя и фамилия');
    await user.clear(fullNameInput);
    await user.type(fullNameInput, 'Новое имя');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));

    expect(await screen.findByText('Данные уже изменены')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Обновить данные' })).toBeInTheDocument();
    expect(screen.getByLabelText('Имя и фамилия')).toHaveValue('Новое имя');
    expect(apiMocks.updateMe).toHaveBeenCalledWith({
      version: 3,
      fullName: 'Новое имя',
      phone: '+7 900 000-00-00',
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('refreshes actual data on request after conflict', async () => {
    const user = userEvent.setup();
    apiMocks.updateMe.mockRejectedValue(new ApiError(409, 'VERSION_CONFLICT', 'Конфликт версий'));
    const freshUser: User = {
      ...baseUser,
      fullName: 'Актуальное имя',
      version: 4,
    };
    const refreshUser = vi.fn<AuthContextValue['refreshUser']>().mockResolvedValue(freshUser);
    renderProfile({ refreshUser });

    const fullNameInput = screen.getByLabelText('Имя и фамилия');
    await user.clear(fullNameInput);
    await user.type(fullNameInput, 'Черновик');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(await screen.findByText('Данные уже изменены')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Обновить данные' }));

    await waitFor(() => {
      expect(refreshUser).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByLabelText('Имя и фамилия')).toHaveValue('Актуальное имя');
  });

  it('requires signing in again after a password change', async () => {
    const user = userEvent.setup();
    apiMocks.changePassword.mockResolvedValue({ data: { ok: true } });
    const logout = vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined);
    renderProfile({ logout });

    await user.type(screen.getByLabelText('Текущий пароль'), 'Old-Password-2026');
    await user.type(screen.getByLabelText('Новый пароль'), 'New-Password-2026');
    await user.click(screen.getByRole('button', { name: 'Сменить пароль' }));

    await waitFor(() => {
      expect(logout).toHaveBeenCalledWith('Пароль изменён. Войдите снова с новым паролем.');
    });
    expect(apiMocks.changePassword).toHaveBeenCalledWith({
      currentPassword: 'Old-Password-2026',
      newPassword: 'New-Password-2026',
    });
  });
});
