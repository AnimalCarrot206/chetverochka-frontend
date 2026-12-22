import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { ThemeProvider } from '@/features/theme/model/ThemeProvider';
import { AppLayout } from './AppLayout';

vi.mock('@/widgets/notification-center/ui/NotificationBell', () => ({
  NotificationBell: () => <div>Центр уведомлений</div>,
}));

const baseUser: User = {
  id: 'user-1',
  email: 'user@example.com',
  fullName: 'Тестовый Пользователь',
  phone: null,
  role: 'ORGANIZER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

function renderLayout(user: User) {
  const value: AuthContextValue = {
    user,
    role: user.role,
    status: user.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthContext.Provider value={value}>
        <ThemeProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<div>Содержимое страницы</div>} />
            </Route>
          </Routes>
        </ThemeProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
});

describe('AppLayout', () => {
  it('shows the users section only to ADMIN', () => {
    renderLayout({ ...baseUser, role: 'ADMIN' });
    expect(screen.getByRole('link', { name: 'Пользователи' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Аудит' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Профиль' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Открыть меню' })).toBeInTheDocument();
    expect(screen.getByText('Содержимое страницы')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
  });

  it('hides admin-only navigation from other roles', () => {
    renderLayout(baseUser);
    expect(screen.queryByRole('link', { name: 'Пользователи' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Аудит' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Отчёты' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Уведомления' })).toBeInTheDocument();
    expect(screen.getByText('Центр уведомлений')).toBeInTheDocument();
  });
});
