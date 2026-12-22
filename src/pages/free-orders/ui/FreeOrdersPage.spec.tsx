import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { ApiError } from '@/shared/api/client';
import { FreeOrdersPage } from './FreeOrdersPage';

const deliveryMocks = vi.hoisted(() => ({
  getFreeOrders: vi.fn(),
  packOrder: vi.fn(),
  readyOrder: vi.fn(),
  claimOrder: vi.fn(),
  releaseOrder: vi.fn(),
  getDeliveryRoute: vi.fn(),
  getOrderParcels: vi.fn(),
  getParcel: vi.fn(),
  pickupParcel: vi.fn(),
  deliverParcel: vi.fn(),
  acceptParcel: vi.fn(),
  createParcelIssue: vi.fn(),
  resolveIssue: vi.fn(),
}));

vi.mock('@/features/deliveries/api/deliveryApi', () => deliveryMocks);

const courier: User = {
  id: 'cour-1',
  email: 'courier@example.com',
  fullName: 'Курьер',
  phone: null,
  role: 'COURIER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const freeOrder = {
  id: '11111111-1111-1111-1111-111111111111',
  revisionId: 'rev-1',
  requestId: 'req-1',
  supplierId: 'sup-1',
  courierId: null,
  pickup: 'Москва, склад 1',
  destination: 'Москва, зал А',
  status: 'READY',
  version: 3,
  createdAt: '2026-12-22T12:00:00.000Z',
  lines: [{ id: 'line-1', name: 'Стаканы', unitCode: 'шт', quantity: '5.000' }],
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user: courier,
    role: courier.role,
    status: courier.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/orders/free']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/orders/free" element={<FreeOrdersPage />} />
            <Route path="/deliveries" element={<div>Страница доставок</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  deliveryMocks.getFreeOrders.mockReset();
  deliveryMocks.claimOrder.mockReset();
  deliveryMocks.getFreeOrders.mockResolvedValue({
    data: [freeOrder],
    meta: { page: 1, pageSize: 50, total: 1, totalPages: 1 },
  });
});

afterEach(() => {
  cleanup();
});

describe('FreeOrdersPage', () => {
  it('shows free orders without prices and claims the selected order', async () => {
    const user = userEvent.setup();
    deliveryMocks.claimOrder.mockResolvedValue({
      data: { ...freeOrder, courierId: courier.id, version: 4 },
    });
    renderPage();
    expect(await screen.findByText('Стаканы')).toBeInTheDocument();
    expect(screen.queryByText(/₽/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Взять заказ' }));
    await waitFor(() => {
      expect(deliveryMocks.claimOrder).toHaveBeenCalledWith(freeOrder.id, { version: 3 });
    });
    expect(await screen.findByText('Страница доставок')).toBeInTheDocument();
  });

  it('keeps the queue and shows a conflict error when claim fails with 409', async () => {
    const user = userEvent.setup();
    deliveryMocks.claimOrder.mockRejectedValue(
      new ApiError(409, 'ALREADY_CLAIMED', 'Объект уже взят другим исполнителем'),
    );
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Взять заказ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Объект уже взят другим исполнителем',
    );
    expect(deliveryMocks.getFreeOrders.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
