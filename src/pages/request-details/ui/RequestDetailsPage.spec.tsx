import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  CategoryListResponse,
  ProductListResponse,
  UnitListResponse,
} from '@/features/catalog/api/catalogApi';
import type {
  CommentListResponse,
  CreateItemInput,
  HistoryListResponse,
  ImportItemsInput,
  RequestCard,
  RequestResponse,
} from '@/features/requests/api/requestApi';
import { ApiError } from '@/shared/api/client';
import { RequestDetailsPage } from './RequestDetailsPage';

const requestMocks = vi.hoisted(() => ({
  getRequests: vi.fn(),
  getFreeRequests: vi.fn(),
  getRequest: vi.fn(),
  createRequest: vi.fn(),
  updateRequest: vi.fn(),
  deleteRequest: vi.fn(),
  addItem: vi.fn<(rid: string, body: CreateItemInput) => Promise<RequestResponse>>(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  importItems: vi.fn<(rid: string, input: ImportItemsInput) => Promise<RequestResponse>>(),
  submitRequest: vi.fn<(rid: string, version: number) => Promise<RequestResponse>>(),
  claimRequest: vi.fn(),
  nextRoundRequest: vi.fn(),
  cancelRequest:
    vi.fn<(rid: string, version: number, reason: string) => Promise<RequestResponse>>(),
  archiveRequest: vi.fn(),
  getComments: vi.fn<() => Promise<CommentListResponse>>(),
  createComment: vi.fn(),
  getHistory: vi.fn<() => Promise<HistoryListResponse>>(),
}));

vi.mock('@/features/requests/api/requestApi', () => requestMocks);

const catalogMocks = vi.hoisted(() => ({
  getCategories: vi.fn<() => Promise<CategoryListResponse>>(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  getUnits: vi.fn<() => Promise<UnitListResponse>>(),
  createUnit: vi.fn(),
  updateUnit: vi.fn(),
  getProducts: vi.fn<() => Promise<ProductListResponse>>(),
  getProduct: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));

vi.mock('@/features/catalog/api/catalogApi', () => catalogMocks);

const offerMocks = vi.hoisted(() => ({
  createInvitations: vi.fn(),
  getRequestInvitations: vi.fn(),
  getInvitations: vi.fn(),
  getInvitation: vi.fn(),
  respondInvitation: vi.fn(),
  declineInvitation: vi.fn(),
  getRevisions: vi.fn(),
  getRevision: vi.fn(),
  getComparison: vi.fn(),
  estimateOffers: vi.fn(),
  submitReview: vi.fn(),
}));

vi.mock('@/features/offers/api/offerApi', () => offerMocks);

const supplierMocks = vi.hoisted(() => ({
  getSuppliers: vi.fn(),
  getSupplierMe: vi.fn(),
  updateSupplierMe: vi.fn(),
}));

vi.mock('@/features/suppliers/api/supplierApi', () => supplierMocks);

const approvalMocks = vi.hoisted(() => ({
  approveRequest: vi.fn(),
  rejectRequest: vi.fn(),
  reopenRequest: vi.fn(),
}));

vi.mock('@/features/approvals/api/approvalApi', () => approvalMocks);

const orderMocks = vi.hoisted(() => ({
  createOrders: vi.fn(),
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  payOrder: vi.fn(),
}));

vi.mock('@/features/orders/api/orderApi', () => orderMocks);

const documentMocks = vi.hoisted(() => ({
  getDocuments: vi.fn(),
  uploadDocument: vi.fn(),
  downloadDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));

vi.mock('@/features/documents/api/documentApi', () => documentMocks);

function OrdersStub() {
  const location = useLocation();
  return <div>Список заказов {location.search}</div>;
}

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

const purchaser: User = { ...organizer, id: 'pur-1', role: 'PURCHASER' };

const baseCard: RequestCard = {
  id: 'req-1',
  number: 'REQ-000001',
  eventId: 'evt-1',
  title: 'Закупка посуды',
  deadline: '2026-12-21T10:00:00.000Z',
  budgetLimit: '50000.00',
  note: 'Срочная закупка',
  purchaserId: null,
  status: 'DRAFT',
  round: 1,
  revisionNo: 0,
  committed: '0.00',
  version: 1,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
  items: [
    {
      id: 'item-1',
      productId: null,
      name: 'Стаканы',
      categoryId: 'cat-1',
      unitId: 'unit-1',
      details: 'Бумажные',
      quantity: '50.000',
    },
  ],
};

const emptyComments: CommentListResponse = {
  data: [],
  meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
};

const emptyHistory: HistoryListResponse = {
  data: [],
  meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
};

function setupSuccessMocks(): void {
  requestMocks.getRequest.mockResolvedValue({ data: baseCard });
  requestMocks.getComments.mockResolvedValue(emptyComments);
  requestMocks.getHistory.mockResolvedValue(emptyHistory);
  catalogMocks.getProducts.mockResolvedValue({
    data: [
      {
        id: 'prod-1',
        name: 'Сахар',
        details: 'Белый',
        categoryId: 'cat-2',
        unitId: 'unit-2',
        version: 1,
      },
    ],
    meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
  });
  catalogMocks.getCategories.mockResolvedValue({
    data: [{ id: 'cat-1', name: 'Посуда', active: true, version: 1 }],
    meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
  });
  catalogMocks.getUnits.mockResolvedValue({
    data: [
      { id: 'unit-1', code: 'шт', name: 'Штука', fractional: false, active: true, version: 1 },
    ],
    meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
  });
  offerMocks.getRequestInvitations.mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 },
  });
  offerMocks.getRevisions.mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 },
  });
  supplierMocks.getSuppliers.mockResolvedValue({
    data: [{ id: 'sup-1', name: 'Поставщик А' }],
    meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
  });
  documentMocks.getDocuments.mockResolvedValue({ data: [] });
}

function renderPage(user: User = organizer) {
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
      <MemoryRouter initialEntries={['/requests/req-1']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/requests/:id" element={<RequestDetailsPage />} />
            <Route path="/orders" element={<OrdersStub />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  setupSuccessMocks();
  requestMocks.addItem.mockReset();
  requestMocks.importItems.mockReset();
  requestMocks.submitRequest.mockReset();
  requestMocks.cancelRequest.mockReset();
  requestMocks.createComment.mockReset();
  requestMocks.getRequest.mockClear();
  approvalMocks.reopenRequest.mockReset();
  orderMocks.createOrders.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('RequestDetailsPage', () => {
  it('shows request parameters and items, and publishes a draft', async () => {
    const user = userEvent.setup();
    requestMocks.submitRequest.mockResolvedValue({
      data: { ...baseCard, status: 'NEW', version: 2 },
    });
    renderPage();

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(screen.getByText('Стаканы')).toBeInTheDocument();
    expect(screen.getByText('Посуда')).toBeInTheDocument();
    expect(screen.getByText('Срочная закупка')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Опубликовать' }));

    await waitFor(() => {
      expect(requestMocks.submitRequest).toHaveBeenCalledWith('req-1', 1);
    });
  });

  it('requires a cancel reason before cancelling the request', async () => {
    const user = userEvent.setup();
    requestMocks.cancelRequest.mockResolvedValue({
      data: { ...baseCard, status: 'CANCELLED', version: 2 },
    });
    renderPage();

    await screen.findByText('REQ-000001 · Закупка посуды');
    await user.click(screen.getByRole('button', { name: 'Отменить заявку' }));
    await user.click(screen.getByRole('button', { name: 'Подтвердить отмену' }));
    expect(screen.getByText('Укажите причину отмены')).toBeInTheDocument();
    expect(requestMocks.cancelRequest).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Причина отмены'), 'Мероприятие перенесено');
    await user.click(screen.getByRole('button', { name: 'Подтвердить отмену' }));

    await waitFor(() => {
      expect(requestMocks.cancelRequest).toHaveBeenCalledWith('req-1', 1, 'Мероприятие перенесено');
    });
  });

  it('asks confirmation before adding a duplicate item and retries with allowDuplicate', async () => {
    const user = userEvent.setup();
    requestMocks.addItem
      .mockRejectedValueOnce(
        new ApiError(409, 'DUPLICATE_ITEM', 'Позиция уже есть', {
          matches: [{ id: 'item-1', name: 'Стаканы' }],
        }),
      )
      .mockResolvedValueOnce({ data: baseCard });
    renderPage();

    await screen.findByText('REQ-000001 · Закупка посуды');
    await user.click(screen.getByRole('button', { name: 'Вручную' }));
    await user.type(screen.getByLabelText('Название'), 'Стаканы');
    await user.selectOptions(screen.getByLabelText('Категория'), 'cat-1');
    await user.selectOptions(screen.getByLabelText('Единица'), 'unit-1');
    await user.type(screen.getByLabelText('Количество'), '10');
    await user.click(screen.getByRole('button', { name: 'Добавить позицию' }));

    expect(await screen.findByText('Позиция уже есть в заявке')).toBeInTheDocument();
    expect(screen.getByText(/Совпадение:/)).toBeInTheDocument();
    expect(requestMocks.addItem).toHaveBeenCalledWith('req-1', {
      version: 1,
      name: 'Стаканы',
      categoryId: 'cat-1',
      unitId: 'unit-1',
      quantity: '10',
    });

    await user.click(screen.getByRole('button', { name: 'Добавить всё равно' }));

    await waitFor(() => {
      expect(requestMocks.addItem).toHaveBeenLastCalledWith('req-1', {
        version: 1,
        name: 'Стаканы',
        categoryId: 'cat-1',
        unitId: 'unit-1',
        quantity: '10',
        allowDuplicate: true,
      });
    });
    expect(await screen.findByText('Позиция добавлена.')).toBeInTheDocument();
  });

  it('shows CSV row and column errors returned by the import endpoint', async () => {
    const user = userEvent.setup();
    requestMocks.importItems.mockRejectedValue(
      new ApiError(
        400,
        'INVALID_CSV',
        'Ошибка CSV: строка 3, колонка quantity: Некорректное количество',
        {
          fields: [
            { field: 'quantity', column: 'quantity', row: 3, reason: 'Некорректное количество' },
          ],
        },
      ),
    );
    renderPage();

    await screen.findByText('REQ-000001 · Закупка посуды');
    const file = new File(
      ['name;category;unitCode;quantity;details\nСалфетки;Посуда;шт;abc;Белые\n'],
      'items.csv',
      { type: 'text/csv' },
    );
    await user.upload(screen.getByLabelText('CSV-файл'), file);
    await user.click(screen.getByRole('button', { name: 'Загрузить CSV' }));

    await waitFor(() => {
      expect(requestMocks.importItems).toHaveBeenCalledWith('req-1', {
        version: 1,
        file,
        allowDuplicate: false,
      });
    });
    expect(
      await screen.findByText('Ошибка CSV: строка 3, колонка quantity: Некорректное количество'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Строка 3, колонка quantity: Некорректное количество'),
    ).toBeInTheDocument();
  });

  it('shows comments, sends a new comment, and switches to the history tab', async () => {
    const user = userEvent.setup();
    requestMocks.getComments.mockResolvedValue({
      data: [
        {
          id: 'comment-1',
          requestId: 'req-1',
          authorId: 'org-1',
          text: 'Нужно уточнить количество',
          createdAt: '2026-01-02T10:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
    requestMocks.getHistory.mockResolvedValue({
      data: [
        {
          id: 'log-1',
          actorId: 'org-1',
          entity: 'PurchaseRequest',
          entityId: 'req-1',
          action: 'submit',
          changes: { from: 'DRAFT', to: 'NEW' },
          createdAt: '2026-01-02T11:00:00.000Z',
          traceId: 'trace-1',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
    requestMocks.createComment.mockResolvedValue({
      data: {
        id: 'comment-2',
        requestId: 'req-1',
        authorId: 'org-1',
        text: 'Уточнил у поставщика',
        createdAt: '2026-01-02T12:00:00.000Z',
      },
    });
    renderPage();

    expect(await screen.findByText('Нужно уточнить количество')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Новый комментарий'), 'Уточнил у поставщика');
    await user.click(screen.getByRole('button', { name: 'Отправить комментарий' }));

    await waitFor(() => {
      expect(requestMocks.createComment).toHaveBeenCalledWith('req-1', 'Уточнил у поставщика');
    });

    await user.click(screen.getByRole('button', { name: 'История' }));
    expect(await screen.findByText('Заявка опубликована')).toBeInTheDocument();
    expect(screen.getByText('Черновик → Новая')).toBeInTheDocument();
  });

  it('lets a purchaser send invitations to active suppliers from the request card', async () => {
    const user = userEvent.setup();
    requestMocks.getRequest.mockResolvedValue({
      data: {
        ...baseCard,
        status: 'COLLECTING',
        purchaserId: 'pur-1',
        version: 5,
        deadline: '2027-01-21T10:00:00.000Z',
      },
    });
    offerMocks.createInvitations.mockResolvedValue({
      data: { requestVersion: 6, invitations: [] },
    });
    renderPage(purchaser);

    expect(await screen.findByText('Приглашения поставщиков')).toBeInTheDocument();
    expect(await screen.findByText('Поставщик А')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Отправить приглашения' }));

    await waitFor(() => {
      expect(offerMocks.createInvitations).toHaveBeenCalledTimes(1);
    });
    const [requestId, payload] = offerMocks.createInvitations.mock.calls[0] as [
      string,
      { version: number; supplierIds: string[]; expiresAt: string },
    ];
    expect(requestId).toBe('req-1');
    expect(payload.version).toBe(5);
    expect(payload.supplierIds).toEqual(['sup-1']);
    expect(Number.isNaN(new Date(payload.expiresAt).getTime())).toBe(false);
  });

  it('lets a purchaser edit items during rework', async () => {
    requestMocks.getRequest.mockResolvedValue({
      data: {
        ...baseCard,
        status: 'REWORK',
        purchaserId: 'pur-1',
        version: 5,
      },
    });
    renderPage(purchaser);

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Добавить позицию' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Опубликовать' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отменить заявку' })).not.toBeInTheDocument();
  });

  it('lets an organizer reopen an approved request with a required reason', async () => {
    const user = userEvent.setup();
    requestMocks.getRequest.mockResolvedValue({
      data: {
        ...baseCard,
        status: 'APPROVED',
        purchaserId: 'pur-1',
        committed: '476.50',
        revisionNo: 1,
        version: 9,
      },
    });
    approvalMocks.reopenRequest.mockResolvedValue({
      data: { ...baseCard, status: 'REWORK', committed: '0.00', version: 10 },
    });
    renderPage(organizer);

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Оформить заказы' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вернуть на доработку (Reopen)' }));
    await user.click(screen.getByRole('button', { name: 'Подтвердить возврат' }));

    expect(screen.getByText('Укажите причину возврата')).toBeInTheDocument();
    expect(approvalMocks.reopenRequest).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText('Причина возврата'),
      'Появились более выгодные предложения',
    );
    await user.click(screen.getByRole('button', { name: 'Подтвердить возврат' }));

    await waitFor(() => {
      expect(approvalMocks.reopenRequest).toHaveBeenCalledWith('req-1', {
        version: 9,
        reason: 'Появились более выгодные предложения',
      });
    });
  });

  it('lets an assigned purchaser create orders and navigates to the orders list', async () => {
    const user = userEvent.setup();
    requestMocks.getRequest.mockResolvedValue({
      data: {
        ...baseCard,
        status: 'APPROVED',
        purchaserId: 'pur-1',
        committed: '476.50',
        revisionNo: 1,
        version: 9,
      },
    });
    orderMocks.createOrders.mockResolvedValue({
      data: {
        orders: [],
        requestVersion: 10,
      },
    });
    renderPage(purchaser);

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Вернуть на доработку (Reopen)' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Оформить заказы' }));

    await waitFor(() => {
      expect(orderMocks.createOrders).toHaveBeenCalledWith('req-1', {
        version: 9,
        revisionNo: 1,
      });
    });
    expect(await screen.findByText('Список заказов ?requestId=req-1')).toBeInTheDocument();
  });
});
