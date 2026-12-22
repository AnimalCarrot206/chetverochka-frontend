import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardResponse } from '@/entities/dashboard/model/types';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { DashboardPage } from './DashboardPage';

const apiMocks = vi.hoisted(() => ({
  getDashboard: vi.fn<() => Promise<DashboardResponse>>(),
}));

vi.mock('@/entities/dashboard/api/dashboardApi', () => apiMocks);

const organizer: User = {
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

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const authValue: AuthContextValue = {
    user: organizer,
    role: organizer.role,
    status: organizer.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <AuthContext.Provider value={authValue}>
          <DashboardPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getDashboard.mockReset();
  apiMocks.getDashboard.mockResolvedValue({
    data: {
      role: 'ORGANIZER',
      counters: [
        { key: 'budget', label: 'Бюджет мероприятий', count: null, amount: '1000.00' },
        { key: 'remaining', label: 'Остаток', count: null, amount: '63.50' },
      ],
      tasks: [
        {
          id: 'request-1',
          kind: 'request',
          title: 'Закупка посуды',
          subtitle: 'Конференция',
          status: 'NEW',
          deadline: '2026-12-31T10:00:00.000Z',
          path: '/requests/request-1',
        },
      ],
      recent: [],
      spending: [
        {
          eventId: 'event-1',
          eventName: 'Конференция',
          budget: '1000.00',
          committed: '936.50',
          paid: '636.50',
          remaining: '63.50',
        },
      ],
    },
  });
});

afterEach(() => {
  cleanup();
});

describe('DashboardPage', () => {
  it('renders role summary counters, tasks and spending', async () => {
    renderDashboard();
    expect(screen.getByRole('heading', { level: 1, name: 'Четверочка' })).toBeInTheDocument();
    expect(await screen.findByText('Бюджет мероприятий')).toBeInTheDocument();
    expect(screen.getByText('Закупка посуды')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Закупка посуды/ })).toHaveAttribute(
      'href',
      '/requests/request-1',
    );
    expect(screen.getAllByText('Конференция').length).toBeGreaterThan(0);
  });
});
