import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { OrderResponse } from '@/features/orders/api/orderApi';
import { OrderDetailsPage } from './OrderDetailsPage';

const orderMocks = vi.hoisted(() => ({
  createOrders: vi.fn(),
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  payOrder: vi.fn(),
}));

vi.mock('@/features/orders/api/orderApi', () => orderMocks);

const organizer: User = {
  id: 'org-1',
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

const courier: User = {
  ...organizer,
  id: 'cour-1',
  email: 'courier@example.com',
  role: 'COURIER',
};

function makeOrder(overrides: Partial<OrderResponse['data']> = {}): OrderResponse {
  return {
    data: {
      id: '11111111-1111-1111-1111-111111111111',
      revisionId: 'rev-1',
      requestId: 'req-1',
      supplierId: 'sup-1',
      courierId: null,
      pickup: 'Москва, склад 1',
      destination: 'Москва, зал А',
      delivery: '100.00',
      total: '636.50',
      status: 'AWAITING_PAYMENT',
      version: 1,
      paidAt: null,
      createdAt: '2026-12-22T12:00:00.000Z',
      lines: [
        {
          id: 'line-1',
          name: 'Стаканы',
          unitCode: 'шт',
          quantity: '1.000',
          price: '536.50',
          subtotal: '536.50',
        },
      ],
      ...overrides,
    },
  };
}

function renderPage(user: User) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user,
    role: user.role,
    status: user.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/orders/11111111-1111-1111-1111-111111111111']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/orders/:id" element={<OrderDetailsPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  orderMocks.getOrder.mockReset();
  orderMocks.getOrder.mockResolvedValue(makeOrder());
});

afterEach(() => {
  cleanup();
});

describe('OrderDetailsPage', () => {
  it('shows lines, payment status and the Pay button for organizer when awaiting payment', async () => {
    renderPage(organizer);
    expect(await screen.findByText('Стаканы')).toBeInTheDocument();
    expect(screen.getByTestId('payment-status')).toHaveTextContent('Ожидает оплаты');
    expect(screen.getByRole('link', { name: 'Оплатить' })).toHaveAttribute(
      'href',
      '/orders/11111111-1111-1111-1111-111111111111/pay',
    );
  });

  it('shows Paid after server confirmation and hides the Pay button', async () => {
    orderMocks.getOrder.mockResolvedValue(
      makeOrder({
        status: 'PAID',
        version: 2,
        paidAt: '2026-12-23T12:00:00.000Z',
      }),
    );
    renderPage(organizer);
    expect(await screen.findByTestId('payment-status')).toHaveTextContent('Оплачено');
    expect(screen.queryByRole('link', { name: 'Оплатить' })).not.toBeInTheDocument();
  });

  it('renders courier projection without prices or totals', async () => {
    orderMocks.getOrder.mockResolvedValue({
      data: {
        id: '11111111-1111-1111-1111-111111111111',
        revisionId: 'rev-1',
        requestId: 'req-1',
        supplierId: 'sup-1',
        courierId: 'cour-1',
        pickup: 'Москва, склад 1',
        destination: 'Москва, зал А',
        status: 'PAID',
        version: 2,
        createdAt: '2026-12-22T12:00:00.000Z',
        lines: [{ id: 'line-1', name: 'Стаканы', unitCode: 'шт', quantity: '1.000' }],
      },
    });
    renderPage(courier);
    expect(await screen.findByText('Стаканы')).toBeInTheDocument();
    expect(screen.queryByText(/₽/)).not.toBeInTheDocument();
    expect(screen.getByTestId('payment-status')).toHaveTextContent('Оплачено');
    expect(screen.queryByRole('link', { name: 'Оплатить' })).not.toBeInTheDocument();
  });
});
