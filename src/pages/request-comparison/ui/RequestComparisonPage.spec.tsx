import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { Comparison, EstimateResult } from '@/features/offers/api/offerApi';
import type { RequestCard } from '@/features/requests/api/requestApi';
import { ApiError } from '@/shared/api/client';
import { RequestComparisonPage } from './RequestComparisonPage';

const offerMocks = vi.hoisted(() => ({
  createInvitations: vi.fn(),
  getRequestInvitations: vi.fn(),
  getInvitations: vi.fn(),
  getInvitation: vi.fn(),
  respondInvitation: vi.fn(),
  declineInvitation: vi.fn(),
  getComparison: vi.fn(),
  estimateOffers: vi.fn(),
  submitReview: vi.fn(),
  getRevisions: vi.fn(),
  getRevision: vi.fn(),
}));

vi.mock('@/features/offers/api/offerApi', () => offerMocks);

const requestMocks = vi.hoisted(() => ({
  getRequest: vi.fn(),
}));

vi.mock('@/features/requests/api/requestApi', () => requestMocks);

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

const requestCard: RequestCard = {
  id: 'req-1',
  number: 'REQ-000001',
  eventId: 'evt-1',
  title: 'Закупка посуды',
  deadline: '2027-01-20T10:00:00.000Z',
  budgetLimit: '1000.00',
  note: null,
  purchaserId: 'pur-1',
  status: 'COLLECTING',
  round: 1,
  revisionNo: 0,
  committed: '0.00',
  version: 8,
  createdAt: '2026-12-22T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
  items: [],
};

const comparison: Comparison = {
  requestId: 'req-1',
  version: 8,
  round: 1,
  deadline: '2027-01-20T10:00:00.000Z',
  budgetLimit: '1000.00',
  items: [
    {
      itemId: 'item-glasses',
      name: 'Стаканы',
      details: 'Бумажные',
      unitCode: 'шт',
      quantity: '3.000',
      minPrice: '125.50',
      offers: [
        {
          offerId: 'offer-a-glasses',
          supplierId: 'sup-a',
          name: 'Поставщик А',
          price: '125.50',
          subtotal: '376.50',
          delivery: '100.00',
          supplyAt: '2027-01-10T10:00:00.000Z',
          terms: 'Самовывоз',
          isMin: true,
        },
        {
          offerId: 'offer-b-glasses',
          supplierId: 'sup-b',
          name: 'Поставщик Б',
          price: '300.00',
          subtotal: '900.00',
          delivery: '50.00',
          supplyAt: '2027-01-12T10:00:00.000Z',
          terms: null,
          isMin: false,
        },
      ],
    },
    {
      itemId: 'item-napkins',
      name: 'Салфетки',
      details: null,
      unitCode: 'шт',
      quantity: '2.000',
      minPrice: '80.00',
      offers: [
        {
          offerId: 'offer-a-napkins',
          supplierId: 'sup-a',
          name: 'Поставщик А',
          price: '80.00',
          subtotal: '160.00',
          delivery: '100.00',
          supplyAt: '2027-01-10T10:00:00.000Z',
          terms: 'Самовывоз',
          isMin: true,
        },
      ],
    },
    {
      itemId: 'item-bags',
      name: 'Пакеты',
      details: null,
      unitCode: 'шт',
      quantity: '1.000',
      minPrice: '250.00',
      offers: [
        {
          offerId: 'offer-b-bags',
          supplierId: 'sup-b',
          name: 'Поставщик Б',
          price: '250.00',
          subtotal: '250.00',
          delivery: '50.00',
          supplyAt: '2027-01-12T10:00:00.000Z',
          terms: null,
          isMin: true,
        },
      ],
    },
  ],
};

function estimateFor(offerIds: string[]): EstimateResult {
  const complete =
    offerIds.includes('offer-a-glasses') &&
    offerIds.includes('offer-a-napkins') &&
    offerIds.includes('offer-b-bags');
  return {
    snapshot: {
      requestId: 'req-1',
      round: 1,
      deadline: '2027-01-20T10:00:00.000Z',
      budgetLimit: '1000.00',
      groups: complete
        ? [
            {
              supplierId: 'sup-a',
              supplierName: 'Поставщик А',
              pickup: 'Москва, склад 1',
              delivery: '100.00',
              supplyAt: '2027-01-10T10:00:00.000Z',
              terms: 'Самовывоз',
              lines: [],
              total: '636.50',
            },
            {
              supplierId: 'sup-b',
              supplierName: 'Поставщик Б',
              pickup: 'Москва, склад 2',
              delivery: '50.00',
              supplyAt: '2027-01-12T10:00:00.000Z',
              terms: null,
              lines: [],
              total: '300.00',
            },
          ]
        : [],
      total: complete ? '936.50' : '0.00',
    },
    total: complete ? '936.50' : '0.00',
    requestLimit: '1000.00',
    requestRemaining: complete ? '63.50' : '1000.00',
    requestExceeded: false,
    eventLimit: '1000.00',
    eventCommitted: '0.00',
    eventRequired: complete ? '936.50' : '0.00',
    eventRemaining: complete ? '63.50' : '1000.00',
    remaining: complete ? '63.50' : '1000.00',
    eventExceeded: false,
    complete,
    missingItemIds: complete ? [] : ['item-bags'],
  };
}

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
      <MemoryRouter initialEntries={['/requests/req-1/comparison']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/requests/:id/comparison" element={<RequestComparisonPage />} />
            <Route path="/requests/:id/review" element={<div>Страница согласования</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  offerMocks.getComparison.mockReset();
  offerMocks.estimateOffers.mockReset();
  offerMocks.submitReview.mockReset();
  requestMocks.getRequest.mockReset();
  requestMocks.getRequest.mockResolvedValue({ data: requestCard });
  offerMocks.getComparison.mockResolvedValue({ data: comparison });
  offerMocks.estimateOffers.mockImplementation((_rid: string, body: { offerIds: string[] }) =>
    Promise.resolve({ data: estimateFor(body.offerIds) }),
  );
  offerMocks.submitReview.mockResolvedValue({
    data: {
      revision: { id: 'rev-1', requestId: 'req-1', number: 1, total: '936.50' },
      request: { ...requestCard, status: 'REVIEW', revisionNo: 1, version: 9 },
    },
  });
});

afterEach(() => {
  cleanup();
});

describe('RequestComparisonPage', () => {
  it('highlights min prices, recalculates estimate live and submits review', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Матрица сравнения')).toBeInTheDocument();
    expect(screen.getAllByText('Лучшая цена').length).toBeGreaterThan(0);
    expect(screen.getByText('Сумма строки: 376,50 ₽')).toBeInTheDocument();
    const submitButton = screen.getByRole('button', { name: 'Отправить на согласование' });
    expect(submitButton).toBeDisabled();

    await user.click(screen.getByLabelText('Стаканы: выбрать Поставщик А за 125.50'));
    await user.click(screen.getByLabelText('Салфетки: выбрать Поставщик А за 80.00'));
    await user.click(screen.getByLabelText('Пакеты: выбрать Поставщик Б за 250.00'));

    await waitFor(() => {
      expect(offerMocks.estimateOffers).toHaveBeenCalledWith('req-1', {
        offerIds: ['offer-a-glasses', 'offer-a-napkins', 'offer-b-bags'],
      });
    });
    expect(await screen.findByText('936,50 ₽')).toBeInTheDocument();
    expect(screen.getAllByText('63,50 ₽').length).toBeGreaterThan(0);

    const enabledSubmit = screen.getByRole('button', { name: 'Отправить на согласование' });
    await waitFor(() => {
      expect(enabledSubmit).toBeEnabled();
    });
    await user.click(enabledSubmit);
    await waitFor(() => {
      expect(offerMocks.submitReview).toHaveBeenCalledWith('req-1', {
        version: 8,
        offerIds: ['offer-a-glasses', 'offer-a-napkins', 'offer-b-bags'],
      });
    });
    expect(await screen.findByText('Страница согласования')).toBeInTheDocument();
  });

  it('shows budget warnings and handles 422 INCOMPLETE_OFFERS', async () => {
    const user = userEvent.setup();
    offerMocks.estimateOffers.mockImplementation((_rid: string, body: { offerIds: string[] }) => {
      const base = estimateFor(body.offerIds);
      return Promise.resolve({
        data: {
          ...base,
          requestExceeded: true,
          eventExceeded: true,
          requestRemaining: '-100.00',
          remaining: '-100.00',
        },
      });
    });
    offerMocks.submitReview.mockRejectedValue(
      new ApiError(422, 'INCOMPLETE_OFFERS', 'Выбраны не все позиции'),
    );
    renderPage();

    await screen.findByText('Матрица сравнения');
    await user.click(screen.getByLabelText('Стаканы: выбрать Поставщик А за 125.50'));
    await user.click(screen.getByLabelText('Салфетки: выбрать Поставщик А за 80.00'));
    await user.click(screen.getByLabelText('Пакеты: выбрать Поставщик Б за 250.00'));

    expect(await screen.findByText('Превышен лимит заявки')).toBeInTheDocument();
    expect(screen.getByText('Превышен бюджет мероприятия')).toBeInTheDocument();

    const submitButton = screen.getByRole('button', { name: 'Отправить на согласование' });
    await waitFor(() => {
      expect(submitButton).toBeEnabled();
    });
    await user.click(submitButton);
    expect(
      await screen.findByText('Выбраны не все позиции: выберите предложение для каждой строки'),
    ).toBeInTheDocument();
  });
});
