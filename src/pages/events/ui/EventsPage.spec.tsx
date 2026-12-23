import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  CreateEventRequest,
  EventItem,
  EventListResponse,
  EventResponse,
  EventsParams,
} from '@/features/events/api/eventApi';
import { EventsPage } from './EventsPage';

const apiMocks = vi.hoisted(() => ({
  getEvents: vi.fn<(params: EventsParams, signal?: AbortSignal) => Promise<EventListResponse>>(),
  getEvent: vi.fn(),
  createEvent: vi.fn<(body: CreateEventRequest) => Promise<EventResponse>>(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  activateEvent: vi.fn(),
  completeEvent: vi.fn(),
  cancelEvent: vi.fn(),
  archiveEvent: vi.fn(),
}));

vi.mock('@/features/events/api/eventApi', () => apiMocks);

const organizer: User = {
  id: 'org-1',
  email: 'organizer@example.com',
  fullName: 'Анна Организатор',
  phone: '+7 900 000-00-00',
  role: 'ORGANIZER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const baseEvent: EventItem = {
  id: 'evt-1',
  organizerId: 'org-1',
  name: 'Ежегодная конференция',
  type: 'Конференция',
  description: 'Описание мероприятия',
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

function listResponse(events: EventItem[]): EventListResponse {
  return {
    data: events,
    meta: { page: 1, pageSize: 20, total: events.length, totalPages: events.length > 0 ? 1 : 0 },
  };
}

function renderEvents() {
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
      <MemoryRouter initialEntries={['/events']}>
        <AuthContext.Provider value={auth}>
          <EventsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getEvents.mockReset();
  apiMocks.createEvent.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('EventsPage', () => {
  it('shows validation errors and does not call the API for an empty form', async () => {
    const user = userEvent.setup();
    apiMocks.getEvents.mockResolvedValue(listResponse([]));
    renderEvents();

    expect(
      await screen.findByText('Мероприятий пока нет. Создайте первое или измените фильтры.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Создать мероприятие' }));
    await user.click(screen.getByRole('button', { name: 'Создать' }));

    expect(screen.getByText('Укажите название')).toBeInTheDocument();
    expect(screen.getByText('Укажите тип мероприятия')).toBeInTheDocument();
    expect(screen.getByText('Укажите город')).toBeInTheDocument();
    expect(screen.getByText('Укажите улицу')).toBeInTheDocument();
    expect(screen.getByText('Укажите дом или корпус')).toBeInTheDocument();
    expect(screen.getByText('Укажите дату и время начала')).toBeInTheDocument();
    expect(screen.getByText('Укажите дату и время окончания')).toBeInTheDocument();
    expect(apiMocks.createEvent).not.toHaveBeenCalled();
  });

  it('creates an event with ISO dates and refreshes the list', async () => {
    const user = userEvent.setup();
    apiMocks.getEvents.mockResolvedValue(listResponse([]));
    apiMocks.createEvent.mockResolvedValue({ data: baseEvent });
    renderEvents();

    await screen.findByText('Мероприятий пока нет. Создайте первое или измените фильтры.');
    await user.click(screen.getByRole('button', { name: 'Создать мероприятие' }));
    await user.type(screen.getByLabelText('Название'), 'Ежегодная конференция');
    await user.type(screen.getByLabelText('Тип'), 'Конференция');
    await user.type(screen.getByLabelText('Город'), 'Пермь');
    await user.type(screen.getByLabelText('Улица / проспект / переулок'), 'ул. Ленина');
    await user.type(screen.getByLabelText('Дом / корпус'), '10');
    await user.type(screen.getByLabelText('Офис / помещение'), 'оф. 205');
    fireEvent.change(screen.getByLabelText('Начало'), { target: { value: '2026-12-20T09:00' } });
    fireEvent.change(screen.getByLabelText('Окончание'), {
      target: { value: '2026-12-21T18:00' },
    });
    await user.type(screen.getByLabelText('Бюджет, ₽'), '150000.00');
    await user.type(screen.getByLabelText('Описание'), 'Описание мероприятия');
    await user.click(screen.getByRole('button', { name: 'Создать' }));

    await waitFor(() => {
      expect(apiMocks.createEvent).toHaveBeenCalledWith({
        name: 'Ежегодная конференция',
        type: 'Конференция',
        location: 'г. Пермь, ул. Ленина, д. 10, оф. 205',
        startAt: new Date('2026-12-20T09:00').toISOString(),
        endAt: new Date('2026-12-21T18:00').toISOString(),
        budget: '150000.00',
        description: 'Описание мероприятия',
      });
    });
    expect(await screen.findByText('Мероприятие создано.')).toBeInTheDocument();
  });

  it('shows events and passes status and search filters to the query', async () => {
    const user = userEvent.setup();
    apiMocks.getEvents.mockResolvedValue(listResponse([baseEvent]));
    renderEvents();

    expect(await screen.findByText('Ежегодная конференция')).toBeInTheDocument();
    expect(screen.getByText('Конференция · г. Москва')).toBeInTheDocument();
    expect(screen.getByText('Найдено: 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ежегодная конференция' })).toHaveAttribute(
      'href',
      '/events/evt-1',
    );

    await user.selectOptions(screen.getByLabelText('Статус'), 'ACTIVE');
    await user.type(screen.getByLabelText('Поиск'), 'конф');
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    await waitFor(() => {
      expect(apiMocks.getEvents).toHaveBeenLastCalledWith(
        { status: 'ACTIVE', q: 'конф', page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      );
    });
  });
});
