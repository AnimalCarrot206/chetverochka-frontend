import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  FreeRequestsParams,
  QueueRequestListResponse,
  RequestCard,
  RequestResponse,
} from '@/features/requests/api/requestApi';
import { ApiError } from '@/shared/api/client';
import { FreeRequestsPage } from './FreeRequestsPage';

const requestMocks = vi.hoisted(() => ({
  getRequests: vi.fn(),
  getFreeRequests:
    vi.fn<
      (params: FreeRequestsParams, signal?: AbortSignal) => Promise<QueueRequestListResponse>
    >(),
  getRequest: vi.fn(),
  createRequest: vi.fn(),
  updateRequest: vi.fn(),
  deleteRequest: vi.fn(),
  addItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  importItems: vi.fn(),
  submitRequest: vi.fn(),
  claimRequest: vi.fn<(rid: string, version: number) => Promise<RequestResponse>>(),
  nextRoundRequest: vi.fn(),
  cancelRequest: vi.fn(),
  archiveRequest: vi.fn(),
  getComments: vi.fn(),
  createComment: vi.fn(),
  getHistory: vi.fn(),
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

const queueResponse: QueueRequestListResponse = {
  data: [
    {
      id: 'req-1',
      number: 'REQ-000001',
      title: 'Закупка посуды',
      deadline: '2026-12-21T10:00:00.000Z',
      itemCount: 2,
      version: 3,
    },
  ],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};

const claimedCard: RequestCard = {
  id: 'req-1',
  number: 'REQ-000001',
  eventId: 'evt-1',
  title: 'Закупка посуды',
  deadline: '2026-12-21T10:00:00.000Z',
  budgetLimit: '50000.00',
  note: null,
  purchaserId: 'pur-1',
  status: 'COLLECTING',
  round: 1,
  revisionNo: 0,
  committed: '0.00',
  version: 4,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
  items: [],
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
      <MemoryRouter initialEntries={['/requests/free']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/requests/free" element={<FreeRequestsPage />} />
            <Route path="/requests/:id" element={<div>Карточка заявки</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  requestMocks.getFreeRequests.mockReset();
  requestMocks.claimRequest.mockReset();
  requestMocks.getFreeRequests.mockResolvedValue(queueResponse);
});

afterEach(() => {
  cleanup();
});

describe('FreeRequestsPage', () => {
  it('shows free requests and passes the search filter to the query', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(screen.getByText(/Позиций: 2/)).toBeInTheDocument();
    expect(screen.getByText('Найдено: 1')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Поиск'), 'посуд');
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    await waitFor(() => {
      expect(requestMocks.getFreeRequests).toHaveBeenLastCalledWith(
        { q: 'посуд', page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      );
    });
  });

  it('claims a free request and opens its card', async () => {
    const user = userEvent.setup();
    requestMocks.claimRequest.mockResolvedValue({ data: claimedCard });
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Взять в работу' }));

    await waitFor(() => {
      expect(requestMocks.claimRequest).toHaveBeenCalledWith('req-1', 3);
    });
    expect(await screen.findByText('Карточка заявки')).toBeInTheDocument();
  });

  it('shows a warning and refreshes the list when the request was already claimed', async () => {
    const user = userEvent.setup();
    requestMocks.claimRequest.mockRejectedValue(
      new ApiError(409, 'ALREADY_CLAIMED', 'Заявка уже взята'),
    );
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Взять в работу' }));

    expect(
      await screen.findByText('Заявка уже взята другим закупщиком. Список обновлён.'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(requestMocks.getFreeRequests).toHaveBeenCalledTimes(2);
    });
  });
});
