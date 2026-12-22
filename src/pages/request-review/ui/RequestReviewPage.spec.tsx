import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { RequestCard } from '@/features/requests/api/requestApi';
import { ApiError } from '@/shared/api/client';
import { RequestReviewPage } from './RequestReviewPage';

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

const requestMocks = vi.hoisted(() => ({
  getRequest: vi.fn(),
}));

vi.mock('@/features/requests/api/requestApi', () => requestMocks);

const eventMocks = vi.hoisted(() => ({
  getEvents: vi.fn(),
  getEvent: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  activateEvent: vi.fn(),
  completeEvent: vi.fn(),
  cancelEvent: vi.fn(),
  archiveEvent: vi.fn(),
}));

vi.mock('@/features/events/api/eventApi', () => eventMocks);

const approvalMocks = vi.hoisted(() => ({
  approveRequest: vi.fn(),
  rejectRequest: vi.fn(),
  reopenRequest: vi.fn(),
}));

vi.mock('@/features/approvals/api/approvalApi', () => approvalMocks);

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

const requestCard: RequestCard = {
  id: 'req-1',
  number: 'REQ-000001',
  eventId: 'evt-1',
  title: 'Закупка посуды',
  deadline: '2027-01-20T10:00:00.000Z',
  budgetLimit: '1000.00',
  note: null,
  purchaserId: 'pur-1',
  status: 'REVIEW',
  round: 1,
  revisionNo: 1,
  committed: '0.00',
  version: 9,
  createdAt: '2026-12-22T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
  items: [],
};

const event = {
  id: 'evt-1',
  organizerId: 'org-1',
  name: 'Конференция',
  type: 'Конференция',
  description: null,
  location: 'Москва, зал А',
  startAt: '2027-01-15T09:00:00.000Z',
  endAt: '2027-01-16T18:00:00.000Z',
  budget: '1000.00',
  committed: '0.00',
  remaining: '1000.00',
  paid: '0.00',
  status: 'ACTIVE',
  version: 3,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const snapshot = {
  requestId: 'req-1',
  round: 1,
  deadline: '2027-01-20T10:00:00.000Z',
  budgetLimit: '1000.00',
  groups: [
    {
      supplierId: 'sup-a',
      supplierName: 'Поставщик А',
      pickup: 'Москва, склад 1',
      delivery: '100.00',
      supplyAt: '2027-01-10T10:00:00.000Z',
      terms: 'Самовывоз',
      lines: [
        {
          itemId: 'item-glasses',
          offerId: 'offer-a-glasses',
          name: 'Стаканы',
          details: 'Бумажные',
          unitCode: 'шт',
          quantity: '3.000',
          price: '125.50',
          subtotal: '376.50',
        },
      ],
      total: '476.50',
    },
  ],
  total: '476.50',
};

const revisionOne = {
  id: 'rev-1',
  requestId: 'req-1',
  number: 1,
  snapshot,
  total: '476.50',
  authorId: 'pur-1',
  createdAt: '2026-12-22T11:00:00.000Z',
  decisions: [],
};

const revisionTwo = {
  ...revisionOne,
  id: 'rev-2',
  number: 2,
  total: '936.50',
  createdAt: '2026-12-22T12:00:00.000Z',
  snapshot: { ...snapshot, total: '936.50' },
};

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
      <MemoryRouter initialEntries={['/requests/req-1/review']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/requests/:id/review" element={<RequestReviewPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  requestMocks.getRequest.mockReset();
  offerMocks.getRevisions.mockReset();
  offerMocks.getRevision.mockReset();
  eventMocks.getEvent.mockReset();
  approvalMocks.approveRequest.mockReset();
  approvalMocks.rejectRequest.mockReset();
  approvalMocks.reopenRequest.mockReset();
  requestMocks.getRequest.mockResolvedValue({ data: requestCard });
  offerMocks.getRevisions.mockResolvedValue({
    data: [revisionTwo, revisionOne],
    meta: { page: 1, pageSize: 100, total: 2, totalPages: 1 },
  });
  offerMocks.getRevision.mockImplementation((_rid: string, revisionId: string) =>
    Promise.resolve({ data: revisionId === 'rev-2' ? revisionTwo : revisionOne }),
  );
  eventMocks.getEvent.mockResolvedValue({ data: event });
});

afterEach(() => {
  cleanup();
});

describe('RequestReviewPage', () => {
  it('shows revision history and snapshot details and switches versions', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Согласование сметы')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Смета №2' })).toBeInTheDocument();
    expect(screen.getByText('Поставщик А')).toBeInTheDocument();
    expect(screen.getByText('Стаканы')).toBeInTheDocument();
    expect(screen.getByText(/Москва, склад 1/)).toBeInTheDocument();
    expect(screen.getByText(/Самовывоз/)).toBeInTheDocument();
    expect(screen.getAllByText('936,50 ₽').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Смета №1/ }));
    await waitFor(() => {
      expect(offerMocks.getRevision).toHaveBeenCalledWith('req-1', 'rev-1', expect.anything());
    });
    await waitFor(() => {
      expect(screen.getAllByText('476,50 ₽').length).toBeGreaterThan(0);
    });
    expect(screen.getByRole('heading', { name: 'Смета №1' })).toBeInTheDocument();
  });

  it('requires a reject reason and sends reject request with the current revision', async () => {
    const user = userEvent.setup();
    approvalMocks.rejectRequest.mockResolvedValue({
      data: { ...requestCard, status: 'REWORK', version: 10 },
    });
    renderPage();

    expect(await screen.findByText('Решение по смете')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Отклонить' }));
    await user.click(screen.getByRole('button', { name: 'Подтвердить отклонение' }));

    expect(screen.getByText('Укажите причину отклонения')).toBeInTheDocument();
    expect(approvalMocks.rejectRequest).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Причина отклонения'), 'Завышена цена на посуду');
    await user.click(screen.getByRole('button', { name: 'Подтвердить отклонение' }));

    await waitFor(() => {
      expect(approvalMocks.rejectRequest).toHaveBeenCalledWith('req-1', {
        version: 9,
        revisionNo: 1,
        reason: 'Завышена цена на посуду',
      });
    });
    expect(
      await screen.findByText('Смета отклонена и возвращена на доработку.'),
    ).toBeInTheDocument();
  });

  it('opens budget confirmation modal and retries approve with confirmIncrease', async () => {
    const user = userEvent.setup();
    approvalMocks.approveRequest
      .mockRejectedValueOnce(
        new ApiError(409, 'BUDGET_EXCEEDED', 'Превышение бюджета', {
          currentEventBudget: '1000.00',
          requiredEventBudget: '1200.00',
          currentBudgetLimit: '900.00',
          requiredRequestLimit: '1100.00',
          requestExceeded: true,
          eventExceeded: true,
          revisionNo: 1,
          revisionTotal: '1100.00',
        }),
      )
      .mockResolvedValueOnce({ data: { ...requestCard, status: 'APPROVED', version: 10 } });
    renderPage();

    expect(await screen.findByText('Решение по смете')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Утвердить' }));

    await waitFor(() => {
      expect(approvalMocks.approveRequest).toHaveBeenCalledWith('req-1', {
        version: 9,
        revisionNo: 1,
        eventVersion: 3,
      });
    });

    const dialog = await screen.findByRole('dialog', { name: 'Превышение бюджета' });
    expect(within(dialog).getByText(/Было: 1\s*000,00\s*₽/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Станет: 1\s*200,00\s*₽/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Было: 900,00\s*₽/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Станет: 1\s*100,00\s*₽/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Подтвердить увеличение' }));

    await waitFor(() => {
      expect(approvalMocks.approveRequest).toHaveBeenLastCalledWith('req-1', {
        version: 9,
        revisionNo: 1,
        eventVersion: 3,
        confirmIncrease: true,
        newEventBudget: '1200.00',
        newBudgetLimit: '1100.00',
      });
    });
    expect(await screen.findByText('Смета утверждена.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
