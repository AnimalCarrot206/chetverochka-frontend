import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  NotificationListResponse,
  NotificationResponse,
  ReadAllNotificationsResponse,
} from '@/entities/notification/model/types';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { NotificationsPage } from './NotificationsPage';

const apiMocks = vi.hoisted(() => ({
  getNotifications:
    vi.fn<
      (
        params: { unread?: boolean; page?: number; pageSize?: number },
        signal?: AbortSignal,
      ) => Promise<NotificationListResponse>
    >(),
  markNotificationRead: vi.fn<(id: string) => Promise<NotificationResponse>>(),
  markAllNotificationsRead: vi.fn<() => Promise<ReadAllNotificationsResponse>>(),
}));

vi.mock('@/entities/notification/api/notificationApi', () => apiMocks);

const baseUser: User = {
  id: 'user-1',
  email: 'organizer@example.com',
  fullName: 'Анна Организатор',
  phone: null,
  role: 'ORGANIZER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const notificationItem = {
  id: 'notification-1',
  type: 'user.pending',
  text: 'Пользователь подтвердил почту и ожидает одобрения.',
  path: '/admin/users',
  readAt: null,
  createdAt: '2026-12-22T10:00:00.000Z',
};

const listResponse: NotificationListResponse = {
  data: [notificationItem],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1, unreadCount: 1 },
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const authValue: AuthContextValue = {
    user: baseUser,
    role: baseUser.role,
    status: baseUser.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/notifications']}>
        <AuthContext.Provider value={authValue}>
          <NotificationsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getNotifications.mockReset();
  apiMocks.markNotificationRead.mockReset();
  apiMocks.markAllNotificationsRead.mockReset();
  apiMocks.getNotifications.mockResolvedValue(listResponse);
  apiMocks.markNotificationRead.mockResolvedValue({
    data: { ...notificationItem, readAt: '2026-12-22T11:00:00.000Z' },
  });
  apiMocks.markAllNotificationsRead.mockResolvedValue({ data: { count: 1 } });
});

afterEach(() => {
  cleanup();
});

describe('NotificationsPage', () => {
  it('renders notifications, sends unread filter and marks as read', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText('Пользователь подтвердил почту и ожидает одобрения.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Всего: 1, непрочитанных: 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть' })).toHaveAttribute('href', '/admin/users');

    await user.click(screen.getByRole('button', { name: 'Непрочитанные' }));
    await waitFor(() => {
      expect(apiMocks.getNotifications).toHaveBeenCalledWith(
        { unread: true, page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      );
    });

    await user.click(screen.getByRole('button', { name: 'Отметить прочитанным' }));
    await waitFor(() => {
      expect(apiMocks.markNotificationRead).toHaveBeenCalledWith('notification-1');
    });

    await user.click(screen.getByRole('button', { name: 'Прочитать все' }));
    await waitFor(() => {
      expect(apiMocks.markAllNotificationsRead).toHaveBeenCalledTimes(1);
    });
  });

  it('shows an empty state', async () => {
    apiMocks.getNotifications.mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0, totalPages: 0, unreadCount: 0 },
    });
    renderPage();
    expect(await screen.findByText('Уведомлений пока нет.')).toBeInTheDocument();
  });
});
