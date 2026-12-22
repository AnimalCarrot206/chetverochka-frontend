import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { EventItem, EventListResponse, EventsParams } from '@/features/events/api/eventApi';
import type {
  CreateRequestInput,
  RequestCard,
  RequestListResponse,
  RequestResponse,
  RequestsParams,
} from '@/features/requests/api/requestApi';
import { RequestsPage } from './RequestsPage';

const requestMocks = vi.hoisted(() => ({
  getRequests:
    vi.fn<(params: RequestsParams, signal?: AbortSignal) => Promise<RequestListResponse>>(),
  getFreeRequests: vi.fn(),
  getRequest: vi.fn(),
  createRequest: vi.fn<(body: CreateRequestInput) => Promise<RequestResponse>>(),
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

vi.mock('@/features/requests/api/requestApi', () => requestMocks);

const eventMocks = vi.hoisted(() => ({
  getEvents: vi.fn<(params: EventsParams, signal?: AbortSignal) => Promise<EventListResponse>>(),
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

const baseEvent: EventItem = {
  id: 'evt-1',
  organizerId: 'org-1',
  name: 'Ежегодная конференция',
  type: 'Конференция',
  description: null,
  location: 'г. Москва',
  startAt: '2026-12-20T09:00:00.000Z',
  endAt: '2026-12-21T18:00:00.000Z',
  budget: '150000.00',
  committed: '0.00',
  remaining: '150000.00',
  paid: '0.00',
  status: 'PLANNING',
  version: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const baseCard: RequestCard = {
  id: 'req-1',
  number: 'REQ-000001',
  eventId: 'evt-1',
  title: 'Закупка посуды',
  deadline: '2026-12-21T10:00:00.000Z',
  budgetLimit: '50000.00',
  note: null,
  purchaserId: null,
  status: 'DRAFT',
  round: 1,
  revisionNo: 0,
  committed: '0.00',
  version: 1,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
  items: [],
};

function eventsResponse(events: EventItem[]): EventListResponse {
  return {
    data: events,
    meta: { page: 1, pageSize: 100, total: events.length, totalPages: events.length > 0 ? 1 : 0 },
  };
}

function requestsResponse(requests: RequestCard[]): RequestListResponse {
  return {
    data: requests,
    meta: {
      page: 1,
      pageSize: 20,
      total: requests.length,
      totalPages: requests.length > 0 ? 1 : 0,
    },
  };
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
      <MemoryRouter initialEntries={['/requests']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/requests/:id" element={<div>Карточка заявки</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  requestMocks.getRequests.mockReset();
  requestMocks.createRequest.mockReset();
  eventMocks.getEvents.mockReset();
  eventMocks.getEvents.mockResolvedValue(eventsResponse([baseEvent]));
});

afterEach(() => {
  cleanup();
});

describe('RequestsPage', () => {
  it('shows validation errors and does not call the API for an empty draft form', async () => {
    const user = userEvent.setup();
    requestMocks.getRequests.mockResolvedValue(requestsResponse([]));
    renderPage();

    expect(
      await screen.findByText('Заявок пока нет. Создайте первый черновик или измените фильтры.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Создать черновик' }));
    await user.click(screen.getByRole('button', { name: 'Создать черновик' }));

    expect(screen.getByText('Выберите мероприятие', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Укажите название заявки')).toBeInTheDocument();
    expect(screen.getByText('Укажите срок поставки')).toBeInTheDocument();
    expect(screen.getByText('Укажите положительный лимит, например 50000.00')).toBeInTheDocument();
    expect(requestMocks.createRequest).not.toHaveBeenCalled();
  });

  it('creates a draft request and navigates to its card', async () => {
    const user = userEvent.setup();
    requestMocks.getRequests.mockResolvedValue(requestsResponse([]));
    requestMocks.createRequest.mockResolvedValue({ data: baseCard });
    renderPage();

    await screen.findByText('Заявок пока нет. Создайте первый черновик или измените фильтры.');
    await user.click(screen.getByRole('button', { name: 'Создать черновик' }));
    await user.selectOptions(
      screen.getByLabelText('Мероприятие', { selector: '#request-event' }),
      'evt-1',
    );
    await user.type(screen.getByLabelText('Название'), 'Закупка посуды');
    fireEvent.change(screen.getByLabelText('Срок поставки'), {
      target: { value: '2026-12-21T10:00' },
    });
    await user.type(screen.getByLabelText('Лимит, ₽'), '50000.00');
    await user.type(screen.getByLabelText('Примечание'), 'Срочно');
    await user.click(screen.getByRole('button', { name: 'Создать черновик' }));

    await waitFor(() => {
      expect(requestMocks.createRequest).toHaveBeenCalledWith({
        eventId: 'evt-1',
        title: 'Закупка посуды',
        deadline: new Date('2026-12-21T10:00').toISOString(),
        budgetLimit: '50000.00',
        note: 'Срочно',
      });
    });
    expect(await screen.findByText('Карточка заявки')).toBeInTheDocument();
  });

  it('shows requests and passes event, status and search filters to the query', async () => {
    const user = userEvent.setup();
    requestMocks.getRequests.mockResolvedValue(requestsResponse([baseCard]));
    renderPage();

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(screen.getByText('Найдено: 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'REQ-000001 · Закупка посуды' })).toHaveAttribute(
      'href',
      '/requests/req-1',
    );

    await user.selectOptions(screen.getByLabelText('Мероприятие'), 'evt-1');
    await user.selectOptions(screen.getByLabelText('Статус'), 'NEW');
    await user.type(screen.getByLabelText('Поиск'), 'посуд');
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    await waitFor(() => {
      expect(requestMocks.getRequests).toHaveBeenLastCalledWith(
        { eventId: 'evt-1', status: 'NEW', q: 'посуд', page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      );
    });
  });

  it('hides the draft form and event filter from a purchaser', async () => {
    requestMocks.getRequests.mockResolvedValue(requestsResponse([baseCard]));
    renderPage(purchaser);

    expect(await screen.findByText('REQ-000001 · Закупка посуды')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Создать черновик' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Мероприятие')).not.toBeInTheDocument();
    expect(requestMocks.getRequests).toHaveBeenCalledWith(
      { status: undefined, q: undefined, page: 1, pageSize: 20 },
      expect.any(AbortSignal),
    );
  });
});
