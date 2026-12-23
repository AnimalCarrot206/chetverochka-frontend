import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  CancelEventRequest,
  EventItem,
  EventResponse,
  EventVersionRequest,
  UpdateEventRequest,
} from '@/features/events/api/eventApi';
import { ApiError } from '@/shared/api/client';
import { EventDetailsPage } from './EventDetailsPage';

const apiMocks = vi.hoisted(() => ({
  getEvents: vi.fn(),
  getEvent: vi.fn<(id: string, signal?: AbortSignal) => Promise<EventResponse>>(),
  createEvent: vi.fn(),
  updateEvent: vi.fn<(id: string, body: UpdateEventRequest) => Promise<EventResponse>>(),
  deleteEvent: vi.fn(),
  activateEvent: vi.fn<(id: string, body: EventVersionRequest) => Promise<EventResponse>>(),
  completeEvent: vi.fn(),
  cancelEvent: vi.fn<(id: string, body: CancelEventRequest) => Promise<EventResponse>>(),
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
  location: 'г. Москва, ул. Тверская, д. 1',
  startAt: '2026-12-20T09:00:00.000Z',
  endAt: '2026-12-21T18:00:00.000Z',
  budget: '150000.00',
  committed: '10000.00',
  remaining: '140000.00',
  paid: '5000.00',
  status: 'PLANNING',
  version: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderDetails() {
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
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route path="/events" element={<p>Список мероприятий</p>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getEvent.mockReset();
  apiMocks.updateEvent.mockReset();
  apiMocks.activateEvent.mockReset();
  apiMocks.cancelEvent.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('EventDetailsPage', () => {
  it('shows event details and financial indicators', async () => {
    apiMocks.getEvent.mockResolvedValue({ data: baseEvent });
    renderDetails();

    expect(
      await screen.findByRole('heading', { name: 'Ежегодная конференция' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Описание мероприятия', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByText('Планирование')).toBeInTheDocument();
    expect(screen.getByText(/10\s000,00\s₽/)).toBeInTheDocument();
    expect(screen.getByText(/140\s000,00\s₽/)).toBeInTheDocument();
    expect(screen.getByText(/5\s000,00\s₽/)).toBeInTheDocument();
  });

  it('keeps entered values on version conflict and refreshes actual data', async () => {
    const user = userEvent.setup();
    apiMocks.getEvent.mockResolvedValueOnce({ data: baseEvent });
    apiMocks.updateEvent.mockRejectedValueOnce(
      new ApiError(409, 'VERSION_CONFLICT', 'Данные уже изменены, обновите страницу'),
    );
    renderDetails();

    const nameInput = await screen.findByLabelText('Название');
    await user.clear(nameInput);
    await user.type(nameInput, 'Новое название');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));

    expect(await screen.findByText('Данные уже изменены')).toBeInTheDocument();
    expect(screen.getByLabelText('Название')).toHaveValue('Новое название');
    expect(apiMocks.updateEvent).toHaveBeenCalledWith('evt-1', {
      version: 1,
      name: 'Новое название',
      type: 'Конференция',
      location: 'г. Москва, ул. Тверская, д. 1',
      startAt: new Date(baseEvent.startAt).toISOString(),
      endAt: new Date(baseEvent.endAt).toISOString(),
      budget: '150000.00',
      description: 'Описание мероприятия',
    });

    apiMocks.getEvent.mockResolvedValueOnce({
      data: { ...baseEvent, name: 'Актуальное название', version: 2 },
    });
    await user.click(screen.getByRole('button', { name: 'Обновить данные' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Название')).toHaveValue('Актуальное название');
    });
    expect(screen.queryByText('Данные уже изменены')).not.toBeInTheDocument();
  });

  it('requires a cancellation reason and sends it with the current version', async () => {
    const user = userEvent.setup();
    apiMocks.getEvent.mockResolvedValue({ data: baseEvent });
    apiMocks.cancelEvent.mockResolvedValue({
      data: { ...baseEvent, status: 'CANCELLED', version: 2 },
    });
    renderDetails();

    await screen.findByRole('heading', { name: 'Ежегодная конференция' });
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await user.click(screen.getByRole('button', { name: 'Подтвердить отмену' }));

    expect(screen.getByText('Укажите причину отмены')).toBeInTheDocument();
    expect(apiMocks.cancelEvent).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Причина отмены'), 'Не собрали участников');
    await user.click(screen.getByRole('button', { name: 'Подтвердить отмену' }));

    await waitFor(() => {
      expect(apiMocks.cancelEvent).toHaveBeenCalledWith('evt-1', {
        version: 1,
        reason: 'Не собрали участников',
      });
    });
    expect(await screen.findByText('Мероприятие отменено.')).toBeInTheDocument();
  });

  it('shows a refresh action when a status transition conflicts', async () => {
    const user = userEvent.setup();
    apiMocks.getEvent.mockResolvedValue({ data: baseEvent });
    apiMocks.activateEvent.mockRejectedValue(
      new ApiError(409, 'VERSION_CONFLICT', 'Версия устарела, обновите мероприятие'),
    );
    renderDetails();

    await screen.findByRole('heading', { name: 'Ежегодная конференция' });
    await user.click(screen.getByRole('button', { name: 'Активировать' }));

    expect(await screen.findByText('Действие не выполнено')).toBeInTheDocument();
    expect(screen.getByText('Версия устарела, обновите мероприятие')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Обновить данные' })).toBeInTheDocument();
    expect(apiMocks.activateEvent).toHaveBeenCalledWith('evt-1', { version: 1 });
  });
});
