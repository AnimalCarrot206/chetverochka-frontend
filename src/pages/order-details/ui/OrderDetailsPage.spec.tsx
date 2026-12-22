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
  deliverParcel: vi.fn(),
  acceptParcel: vi.fn(),
  createParcelIssue: vi.fn(),
  resolveIssue: vi.fn(),
}));

const requestMocks = vi.hoisted(() => ({
  getRequests: vi.fn(),
  getFreeRequests: vi.fn(),
  getRequest: vi.fn(),
  createRequest: vi.fn(),
  updateRequest: vi.fn(),
  deleteRequest: vi.fn(),
  addItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  importItems: vi.fn(),
  submitRequest: vi.fn(),
  claimRequest: vi.fn(),
  nextRoundRequest: vi.fn(),
  cancelRequest: vi.fn(),
  archiveRequest: vi.fn(),
  getComments: vi.fn(),
  createComment: vi.fn(),
  getHistory: vi.fn(),
}));

const documentMocks = vi.hoisted(() => ({
  getDocuments: vi.fn(),
  uploadDocument: vi.fn(),
  downloadDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));

vi.mock('@/features/orders/api/orderApi', () => orderMocks);
vi.mock('@/features/deliveries/api/deliveryApi', () => deliveryMocks);
vi.mock('@/features/requests/api/requestApi', () => requestMocks);
vi.mock('@/features/documents/api/documentApi', () => documentMocks);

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

const purchaser: User = {
  ...organizer,
  id: 'pur-1',
  email: 'purchaser@example.com',
  role: 'PURCHASER',
};

function makeParcel(overrides: Record<string, unknown> = {}) {
  return {
    id: '22222222-2222-2222-2222-222222222222',
    orderId: '11111111-1111-1111-1111-111111111111',
    number: 1,
    status: 'DELIVERED',
    version: 3,
    pickedAt: '2026-12-23T09:00:00.000Z',
    deliveredAt: '2026-12-23T10:00:00.000Z',
    acceptedAt: null,
    acceptedById: null,
    lines: [{ orderLineId: 'line-1', name: 'Стаканы', unitCode: 'шт', quantity: '5.000' }],
    issues: [],
    ...overrides,
  };
}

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
  deliveryMocks.acceptParcel.mockReset();
  deliveryMocks.createParcelIssue.mockReset();
  deliveryMocks.resolveIssue.mockReset();
  deliveryMocks.deliverParcel.mockReset();
  deliveryMocks.readyOrder.mockResolvedValue({
    data: { ...makeOrder().data, status: 'READY', version: 4, parcels: [] },
  });
  requestMocks.getRequest.mockReset();
  requestMocks.getRequest.mockResolvedValue({
    data: {
      id: 'req-1',
      number: 'REQ-000001',
      eventId: 'event-1',
      title: 'Закупка',
      deadline: '2026-12-25T12:00:00.000Z',
      budgetLimit: '10000.00',
      note: null,
      purchaserId: 'pur-1',
      status: 'PARTIAL',
      round: 1,
      revisionNo: 1,
      committed: '1000.00',
      version: 5,
      createdAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-22T12:00:00.000Z',
      items: [],
    },
  });
  requestMocks.archiveRequest.mockReset();
  requestMocks.archiveRequest.mockResolvedValue({ data: { status: 'ARCHIVED', version: 6 } });
  documentMocks.getDocuments.mockReset();
  documentMocks.getDocuments.mockResolvedValue({ data: [] });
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

  it('T19: organizer accepts a delivered parcel and registers a damaged issue', async () => {
    const user = userEvent.setup();
    const parcel = makeParcel();
    orderMocks.getOrder.mockResolvedValue(
      makeOrder({
        status: 'DELIVERED',
        version: 5,
        paidAt: '2026-12-23T12:00:00.000Z',
      }),
    );
    deliveryMocks.getOrderParcels.mockResolvedValue({ data: [parcel] });
    deliveryMocks.acceptParcel.mockResolvedValue({
      data: { ...parcel, status: 'ACCEPTED', version: 4 },
    });
    deliveryMocks.createParcelIssue.mockResolvedValue({
      data: {
        ...parcel,
        status: 'ISSUE',
        version: 4,
        issues: [
          {
            id: 'issue-1',
            parcelId: parcel.id,
            actorId: organizer.id,
            kind: 'DAMAGED',
            comment: 'Повреждена упаковка',
            resolution: null,
            createdAt: '2026-12-23T11:00:00.000Z',
            resolvedAt: null,
          },
        ],
      },
    });
    renderPage(organizer);
    await user.click(await screen.findByRole('button', { name: 'Принять посылку' }));
    await waitFor(() => {
      expect(deliveryMocks.acceptParcel).toHaveBeenCalledWith(parcel.id, { version: 3 });
    });
    await user.click(screen.getByRole('button', { name: 'Зафиксировать проблему' }));
    await user.selectOptions(screen.getByLabelText('Тип проблемы'), 'DAMAGED');
    await user.type(screen.getByLabelText('Комментарий'), 'Повреждена упаковка');
    await user.click(screen.getByRole('button', { name: 'Зарегистрировать проблему' }));
    await waitFor(() => {
      expect(deliveryMocks.createParcelIssue).toHaveBeenCalledWith(parcel.id, {
        version: 3,
        kind: 'DAMAGED',
        comment: 'Повреждена упаковка',
      });
    });
  });

  it('T19: purchaser sees an open issue and submits its resolution', async () => {
    const user = userEvent.setup();
    const parcel = makeParcel({
      status: 'ISSUE',
      version: 4,
      issues: [
        {
          id: 'issue-1',
          parcelId: '22222222-2222-2222-2222-222222222222',
          actorId: organizer.id,
          kind: 'DAMAGED',
          comment: 'Повреждена упаковка',
          resolution: null,
          createdAt: '2026-12-23T11:00:00.000Z',
          resolvedAt: null,
        },
      ],
    });
    orderMocks.getOrder.mockResolvedValue(
      makeOrder({
        status: 'DELIVERED',
        version: 5,
        paidAt: '2026-12-23T12:00:00.000Z',
      }),
    );
    deliveryMocks.getOrderParcels.mockResolvedValue({ data: [parcel] });
    deliveryMocks.resolveIssue.mockResolvedValue({
      data: { ...parcel, status: 'DELIVERED', version: 5 },
    });
    renderPage(purchaser);
    expect(await screen.findByText('Повреждена упаковка')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Описание урегулирования'), 'Поставщик заменил позицию');
    await user.click(screen.getByRole('button', { name: 'Урегулировать' }));
    await waitFor(() => {
      expect(deliveryMocks.resolveIssue).toHaveBeenCalledWith('issue-1', {
        version: 4,
        resolution: 'Поставщик заменил позицию',
      });
    });
  });

  it('T21: organizer archives the completed request from the order card', async () => {
    const user = userEvent.setup();
    requestMocks.getRequest.mockResolvedValue({
      data: {
        id: 'req-1',
        number: 'REQ-000001',
        eventId: 'event-1',
        title: 'Закупка',
        deadline: '2026-12-25T12:00:00.000Z',
        budgetLimit: '10000.00',
        note: null,
        purchaserId: 'pur-1',
        status: 'COMPLETED',
        round: 1,
        revisionNo: 1,
        committed: '1000.00',
        version: 7,
        createdAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-22T12:00:00.000Z',
        items: [],
      },
    });
    orderMocks.getOrder.mockResolvedValue(
      makeOrder({
        status: 'ACCEPTED',
        version: 7,
        paidAt: '2026-12-23T12:00:00.000Z',
      }),
    );
    renderPage(organizer);
    await user.click(await screen.findByRole('button', { name: 'Архивировать заявку' }));
    await waitFor(() => {
      expect(requestMocks.archiveRequest).toHaveBeenCalledWith('req-1', 7);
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
