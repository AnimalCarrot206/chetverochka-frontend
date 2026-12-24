import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { OrderResponse, PayOrderResponse } from '@/features/orders/api/orderApi';
import { OrderPaymentPage } from './OrderPaymentPage';

const orderMocks = vi.hoisted(() => ({
  createOrders: vi.fn(),
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  payOrder: vi.fn(),
}));

vi.mock('@/features/orders/api/orderApi', () => orderMocks);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

const orderResponse: OrderResponse = {
  data: {
    id: 'order-1',
    revisionId: 'rev-1',
    requestId: 'req-1',
    supplierId: 'sup-1',
    courierId: null,
    pickup: 'Москва, склад 1',
    destination: 'Москва, зал А',
    delivery: '100.00',
    total: '636.50',
    status: 'AWAITING_PAYMENT',
    version: 3,
    paidAt: null,
    createdAt: '2026-12-22T12:00:00.000Z',
    lines: [],
  },
};

const paidResponse: PayOrderResponse = {
  data: {
    payment: {
      id: 'pay-1',
      orderId: 'order-1',
      amount: '636.50',
      paidAt: '2026-12-23T12:00:00.000Z',
      mode: 'SIMULATED',
    },
    orderStatus: 'PAID',
  },
};

function LocationProbe() {
  const location = useLocation();
  const navigationType = useNavigationType();
  return <div data-testid="location">{`${location.pathname}|${navigationType}`}</div>;
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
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
      <MemoryRouter initialEntries={['/orders/order-1/pay']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/orders/:id/pay" element={<OrderPaymentPage />} />
            <Route path="/orders/:id" element={<LocationProbe />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillValidCard(
  user: ReturnType<typeof userEvent.setup>,
  overrides?: Partial<{
    number: string;
    holder: string;
    month: string;
    year: string;
    cvc: string;
  }>,
) {
  const values = {
    number: '4242 4242 4242 4242',
    holder: 'TEST USER',
    month: '12',
    year: String(new Date().getFullYear() + 1),
    cvc: '123',
    ...overrides,
  };
  await user.clear(screen.getByLabelText('Номер карты'));
  await user.type(screen.getByLabelText('Номер карты'), values.number);
  await user.clear(screen.getByLabelText('Имя на карте'));
  await user.type(screen.getByLabelText('Имя на карте'), values.holder);
  await user.clear(screen.getByLabelText('Месяц'));
  await user.type(screen.getByLabelText('Месяц'), values.month);
  await user.clear(screen.getByLabelText('Год'));
  await user.type(screen.getByLabelText('Год'), values.year);
  await user.clear(screen.getByLabelText('CVC'));
  await user.type(screen.getByLabelText('CVC'), values.cvc);
}

beforeEach(() => {
  orderMocks.getOrder.mockReset();
  orderMocks.payOrder.mockReset();
  orderMocks.getOrder.mockResolvedValue(orderResponse);
  orderMocks.payOrder.mockResolvedValue(paidResponse);
});

afterEach(() => {
  cleanup();
});

describe('OrderPaymentPage', () => {
  it('T14: rejects invalid number, expired month and another Luhn-valid card without sending pay', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText(
        'Учебная оплата. Используйте только тестовую карту. Деньги не списываются',
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Тестовая оплата заказа' }),
    ).toBeInTheDocument();

    // Неверный номер (не проходит Луна).
    await fillValidCard(user, { number: '1234 5678 9012 3456' });
    await user.click(screen.getByRole('button', { name: 'Оплатить' }));
    expect(await screen.findByText('Номер карты не проходит проверку Луна')).toBeInTheDocument();
    expect(orderMocks.payOrder).not.toHaveBeenCalled();

    // Другая валидная по Луну карта.
    await fillValidCard(user, { number: '5555 5555 5555 4444' });
    await user.click(screen.getByRole('button', { name: 'Оплатить' }));
    expect(
      await screen.findByText('Допустима только тестовая карта 4242 4242 4242 4242'),
    ).toBeInTheDocument();
    expect(orderMocks.payOrder).not.toHaveBeenCalled();

    // Просроченный месяц.
    await fillValidCard(user, {
      month: '12',
      year: String(new Date().getFullYear() - 1),
    });
    await user.click(screen.getByRole('button', { name: 'Оплатить' }));
    expect(await screen.findByText('Срок действия карты истёк')).toBeInTheDocument();
    expect(orderMocks.payOrder).not.toHaveBeenCalled();
  });

  it('T15: fills test data, sends only version and Idempotency-Key, and navigates with replace after server response', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('button', { name: 'Оплатить' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Заполнить тестовыми данными' }));
    expect(screen.getByLabelText('Номер карты')).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByLabelText('Имя на карте')).toHaveValue('TEST USER');
    expect(screen.getByLabelText('Месяц')).toHaveValue('12');
    expect(screen.getByLabelText('Год')).toHaveValue(String(new Date().getFullYear() + 1));
    expect(screen.getByLabelText('CVC')).toHaveValue('123');

    await user.click(screen.getByRole('button', { name: 'Оплатить' }));

    await waitFor(() => {
      expect(orderMocks.payOrder).toHaveBeenCalledTimes(1);
    });
    const [orderId, body, key] = orderMocks.payOrder.mock.calls[0] as [
      string,
      Record<string, unknown>,
      string,
    ];
    expect(orderId).toBe('order-1');
    expect(Object.keys(body)).toEqual(['version']);
    expect(body).toEqual({ version: 3 });
    expect(key).toMatch(UUID_PATTERN);
    const calls = orderMocks.payOrder.mock.calls as [string, Record<string, unknown>, string][];
    const payload = JSON.stringify(calls.map((call) => [call[1], call[2]]));
    expect(payload).not.toContain('4242');
    expect(payload).not.toContain('TEST USER');
    expect(payload).not.toContain('123');

    expect(await screen.findByTestId('location')).toHaveTextContent('/orders/order-1|REPLACE');
  });

  it('works over plain HTTP where crypto.randomUUID is unavailable (insecure context)', async () => {
    const original = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    try {
      const user = userEvent.setup();
      renderPage();
      expect(await screen.findByRole('button', { name: 'Оплатить' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Заполнить тестовыми данными' }));
      await user.click(screen.getByRole('button', { name: 'Оплатить' }));

      await waitFor(() => {
        expect(orderMocks.payOrder).toHaveBeenCalledTimes(1);
      });
      const [, body, key] = orderMocks.payOrder.mock.calls[0] as [
        string,
        Record<string, unknown>,
        string,
      ];
      expect(body).toEqual({ version: 3 });
      expect(key).toMatch(UUID_PATTERN);
      expect(await screen.findByTestId('location')).toHaveTextContent('/orders/order-1|REPLACE');
    } finally {
      if (original !== undefined) {
        Object.defineProperty(crypto, 'randomUUID', original);
      } else {
        delete (crypto as { randomUUID?: unknown }).randomUUID;
      }
    }
  });

  it('T15: retry after a lost response reuses the same Idempotency-Key and sends no card data', async () => {
    orderMocks.payOrder.mockRejectedValueOnce(new Error('network down'));
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('button', { name: 'Оплатить' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Заполнить тестовыми данными' }));
    await user.click(screen.getByRole('button', { name: 'Оплатить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось связаться с сервером');

    await user.click(screen.getByRole('button', { name: 'Оплатить' }));
    await waitFor(() => {
      expect(orderMocks.payOrder).toHaveBeenCalledTimes(2);
    });
    const first = orderMocks.payOrder.mock.calls[0] as [string, unknown, string];
    const second = orderMocks.payOrder.mock.calls[1] as [string, unknown, string];
    expect(first[2]).toMatch(UUID_PATTERN);
    expect(second[2]).toBe(first[2]);
    expect(second[1]).toEqual({ version: 3 });
    expect(await screen.findByTestId('location')).toHaveTextContent('/orders/order-1|REPLACE');
  });
});
