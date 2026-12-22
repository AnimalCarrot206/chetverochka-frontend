import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  EventItem,
  EventListResponse,
  EventsParams,
} from '@/features/events/api/eventApi';
import type {
  ReportRequestRow,
  ReportsExportParams,
  ReportsParams,
  ReportsRequestsResponse,
} from '@/features/reports/api/reportApi';
import { ReportsPage } from './ReportsPage';

const reportMocks = vi.hoisted(() => ({
  getReportsRequests:
    vi.fn<(params: ReportsParams, signal?: AbortSignal) => Promise<ReportsRequestsResponse>>(),
  exportReportsRequests:
    vi.fn<
      (
        params: ReportsExportParams,
      ) => Promise<{ blob: Blob; filename: string | null; contentType: string }>
    >(),
}));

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

const downloadMocks = vi.hoisted(() => ({
  saveBlob: vi.fn<(blob: Blob, filename: string) => void>(),
}));

vi.mock('@/features/reports/api/reportApi', () => reportMocks);
vi.mock('@/features/events/api/eventApi', () => eventMocks);
vi.mock('@/shared/lib/download', () => downloadMocks);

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

const event: EventItem = {
  id: 'evt-1',
  organizerId: 'org-1',
  name: 'Конференция 2026',
  type: 'Конференция',
  description: null,
  location: 'Москва',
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

const row: ReportRequestRow = {
  number: 'REQ-000001',
  eventName: 'Конференция 2026',
  title: 'Посуда для кофе-брейка',
  status: 'COMPLETED',
  createdAt: '2026-12-20T10:00:00.000Z',
  deadline: '2026-12-25T12:00:00.000Z',
  organizerName: 'Анна Организатор',
  purchaserName: 'Борис Закупщик',
  budgetLimit: '10000.00',
  committed: '936.50',
  paid: '600.00',
  remainingToPay: '336.50',
  acceptedAt: '2026-12-23T10:00:00.000Z',
};

function reportsResponse(overrides: Partial<ReportsRequestsResponse> = {}): ReportsRequestsResponse {
  return {
    data: [row],
    meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    totals: {
      budgetLimit: '10000.00',
      committed: '936.50',
      paid: '600.00',
      remainingToPay: '336.50',
    },
    ...overrides,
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
      <MemoryRouter initialEntries={['/reports']}>
        <AuthContext.Provider value={auth}>
          <ReportsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  reportMocks.getReportsRequests.mockReset();
  reportMocks.exportReportsRequests.mockReset();
  downloadMocks.saveBlob.mockReset();
  eventMocks.getEvents.mockReset();
  reportMocks.getReportsRequests.mockResolvedValue(reportsResponse());
  eventMocks.getEvents.mockResolvedValue({
    data: [event],
    meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
  });
});

afterEach(() => {
  cleanup();
});

describe('ReportsPage', () => {
  it('loads the report table with totals and default query params', async () => {
    renderPage();

    expect(await screen.findByText('Посуда для кофе-брейка')).toBeInTheDocument();
    expect(screen.getByText('REQ-000001')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Завершена' })).toBeInTheDocument();
    expect(screen.getByText('Найдено заявок: 1')).toBeInTheDocument();

    const totals = screen.getByTestId('reports-totals');
    expect(totals).toHaveTextContent('Итого');
    expect(totals).toHaveTextContent(/10\s*000,00/);
    expect(totals).toHaveTextContent(/936,50/);
    expect(totals).toHaveTextContent(/336,50/);

    const params = reportMocks.getReportsRequests.mock.calls[0]?.[0];
    expect(params).toBeDefined();
    expect(params?.from).not.toBe('');
    expect(params?.to).not.toBe('');
    expect(params?.eventId).toBeUndefined();
    expect(params?.status).toBeUndefined();
    expect(params?.closedOnly).toBeUndefined();
    expect(params?.page).toBe(1);
    expect(params?.pageSize).toBe(20);
    expect(params?.sort).toBe('createdAt');
    expect(params?.direction).toBe('desc');
  });

  it('applies event, status and closedOnly filters', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Посуда для кофе-брейка');
    await screen.findByRole('option', { name: 'Конференция 2026' });
    await user.selectOptions(screen.getByLabelText('Мероприятие'), 'evt-1');
    await user.selectOptions(screen.getByLabelText('Статус'), 'COMPLETED');
    await user.click(
      screen.getByLabelText('Только закрытые заявки (завершённые и архивные с приёмкой)'),
    );

    await waitFor(() => {
      const params = reportMocks.getReportsRequests.mock.calls.at(-1)?.[0];
      expect(params).toMatchObject({
        eventId: 'evt-1',
        status: 'COMPLETED',
        closedOnly: true,
        page: 1,
      });
    });
  });

  it('validates the date range and blocks export', async () => {
    renderPage();

    await screen.findByText('Посуда для кофе-брейка');
    fireEvent.change(screen.getByLabelText('С даты'), { target: { value: '2026-12-31' } });
    fireEvent.change(screen.getByLabelText('По дату'), { target: { value: '2026-12-01' } });

    expect(
      await screen.findByText('Дата начала периода должна быть раньше даты окончания'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Экспорт CSV' })).toBeDisabled();
  });

  it('exports CSV and XLSX and saves the downloaded files', async () => {
    const user = userEvent.setup();
    const csvBlob = new Blob(['csv']);
    const xlsxBlob = new Blob(['xlsx']);
    reportMocks.exportReportsRequests
      .mockResolvedValueOnce({
        blob: csvBlob,
        filename: 'requests-report.csv',
        contentType: 'text/csv',
      })
      .mockResolvedValueOnce({
        blob: xlsxBlob,
        filename: null,
        contentType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    renderPage();

    await screen.findByText('Посуда для кофе-брейка');
    await user.click(screen.getByRole('button', { name: 'Экспорт CSV' }));

    await waitFor(() => {
      expect(reportMocks.exportReportsRequests).toHaveBeenCalledWith(
        expect.objectContaining({ format: 'csv', eventId: undefined, status: undefined }),
      );
    });
    expect(downloadMocks.saveBlob).toHaveBeenCalledWith(csvBlob, 'requests-report.csv');
    expect(await screen.findByText('Отчёт экспортирован в CSV.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Экспорт XLSX' }));
    await waitFor(() => {
      expect(reportMocks.exportReportsRequests).toHaveBeenLastCalledWith(
        expect.objectContaining({ format: 'xlsx' }),
      );
    });
    expect(downloadMocks.saveBlob).toHaveBeenCalledWith(xlsxBlob, 'requests-report.xlsx');
    expect(await screen.findByText('Отчёт экспортирован в XLSX.')).toBeInTheDocument();
  });
});
