import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { RequestCard } from '@/features/requests/api/requestApi';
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
  requestMocks.getRequest.mockResolvedValue({ data: requestCard });
  offerMocks.getRevisions.mockResolvedValue({
    data: [revisionTwo, revisionOne],
    meta: { page: 1, pageSize: 100, total: 2, totalPages: 1 },
  });
  offerMocks.getRevision.mockImplementation((_rid: string, revisionId: string) =>
    Promise.resolve({ data: revisionId === 'rev-2' ? revisionTwo : revisionOne }),
  );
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
});
