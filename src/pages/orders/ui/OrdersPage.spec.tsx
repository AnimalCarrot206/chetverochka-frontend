import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { OrderListResponse } from '@/features/orders/api/orderApi';
import { OrdersPage } from './OrdersPage';

const orderMocks = vi.hoisted(() => ({
  createOrders: vi.fn(),
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  payOrder: vi.fn(),
}));

vi.mock('@/features/orders/api/orderApi', () => orderMocks);

const purchaser: User = {
  id: 'pur-1',
  email: 'purchaser@example.com',
  fullName: 'Пётр Закупщик',
  phone: null,
  role: 'PURCHASER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const orderList: OrderListResponse = {
  data: [
    {
      id: '11111111-1111-1111-1111-111111111111',
      revisionId: 'rev-1',
      requestId: 'req-1',
      supplierId: 'sup-a',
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
          quantity: '3.000',
          price: '125.50',
          subtotal: '376.50',
        },
      ],
    },
  ],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user: purchaser,
    role: purchaser.role,
    status: purchaser.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/orders?requestId=req-1']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/orders" element={<OrdersPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  orderMocks.getOrders.mockReset();
  orderMocks.getOrders.mockResolvedValue(orderList);
});

afterEach(() => {
  cleanup();
});

describe('OrdersPage', () => {
  it('loads orders for the request from the query string and shows order details', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Заказы' })).toBeInTheDocument();
    expect(await screen.findByText('Заказ 11111111')).toBeInTheDocument();
    expect(screen.getAllByText('Ожидает оплаты').length).toBeGreaterThan(0);
    expect(screen.getByText('Москва, склад 1')).toBeInTheDocument();
    expect(screen.getByText('Москва, зал А · 100,00 ₽')).toBeInTheDocument();
    expect(screen.getByText('sup-a')).toBeInTheDocument();
    expect(screen.getByText('Стаканы')).toBeInTheDocument();
    expect(screen.getByText('3.000 шт')).toBeInTheDocument();
    expect(screen.getAllByText('636,50 ₽').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Открыть заявку' })).toHaveAttribute(
      'href',
      '/requests/req-1',
    );

    await waitFor(() => {
      expect(orderMocks.getOrders).toHaveBeenCalledWith(
        { page: 1, pageSize: 20, requestId: 'req-1' },
        expect.anything(),
      );
    });
  });
});
