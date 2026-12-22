import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
}));

vi.mock('@/features/orders/api/orderApi', () => orderMocks);
vi.mock('@/features/deliveries/api/deliveryApi', () => deliveryMocks);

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

const supplier: User = {
  ...organizer,
  id: 'sup-user-1',
  email: 'supplier@example.com',
  role: 'SUPPLIER',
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
  deliveryMocks.packOrder.mockReset();
  deliveryMocks.readyOrder.mockReset();
  deliveryMocks.getOrderParcels.mockReset();
  deliveryMocks.getOrderParcels.mockResolvedValue({ data: [] });
  deliveryMocks.readyOrder.mockResolvedValue({
    data: { ...makeOrder().data, status: 'READY', version: 4, parcels: [] },
  });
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

  it('lets supplier start packing a paid order', async () => {
    const user = userEvent.setup();
    orderMocks.getOrder.mockResolvedValue(
      makeOrder({ status: 'PAID', version: 2, paidAt: '2026-12-23T12:00:00.000Z' }),
    );
    deliveryMocks.packOrder.mockResolvedValue(
      makeOrder({ status: 'PACKING', version: 3, paidAt: '2026-12-23T12:00:00.000Z' }),
    );
    renderPage(supplier);
    const button = await screen.findByRole('button', { name: 'Начать сборку' });
    await user.click(button);
    await waitFor(() => {
      expect(deliveryMocks.packOrder).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111', {
        version: 2,
      });
    });
  });

  it('validates allocated quantities and submits a 2+3 parcel split', async () => {
    const user = userEvent.setup();
    const base = makeOrder({
      status: 'PACKING',
      version: 3,
      paidAt: '2026-12-23T12:00:00.000Z',
      lines: [
        {
          id: 'line-1',
          name: 'Стаканы',
          unitCode: 'шт',
          quantity: '5.000',
          price: '100.00',
          subtotal: '500.00',
        },
      ],
    });
    orderMocks.getOrder.mockResolvedValue(base);
    renderPage(supplier);
    expect(await screen.findByText('Распределено 5.000 из 5.000 шт')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Добавить посылку' }));
    const inputs = screen.getAllByLabelText('Стаканы (шт)');
    expect(inputs).toHaveLength(2);
    const firstInput = inputs[0];
    const secondInput = inputs[1];
    if (firstInput === undefined || secondInput === undefined) return;
    await user.clear(firstInput);
    await user.type(firstInput, '2');
    await user.type(secondInput, '3');
    expect(await screen.findByText('Распределено 5.000 из 5.000 шт')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Отметить готовность' }));
    await waitFor(() => {
      expect(deliveryMocks.readyOrder).toHaveBeenCalledWith(
        '11111111-1111-1111-1111-111111111111',
        {
          version: 3,
          parcels: [
            { lines: [{ orderLineId: 'line-1', quantity: '2.000' }] },
            { lines: [{ orderLineId: 'line-1', quantity: '3.000' }] },
          ],
        },
      );
    });
  });
});
