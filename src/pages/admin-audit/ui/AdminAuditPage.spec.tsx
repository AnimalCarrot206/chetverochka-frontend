import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  AdminAuditParams,
  AuditEntry,
  AuditListResponse,
} from '@/features/admin/api/adminApi';
import { AdminAuditPage } from './AdminAuditPage';

const adminMocks = vi.hoisted(() => ({
  getAdminAudit:
    vi.fn<(params: AdminAuditParams, signal?: AbortSignal) => Promise<AuditListResponse>>(),
  getAdminUsers: vi.fn(),
  approveAdminUser: vi.fn(),
  rejectAdminUser: vi.fn(),
  blockAdminUser: vi.fn(),
  unblockAdminUser: vi.fn(),
}));

vi.mock('@/features/admin/api/adminApi', () => adminMocks);

const admin: User = {
  id: 'admin-1',
  email: 'admin@example.com',
  fullName: 'Администратор',
  phone: null,
  role: 'ADMIN',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const entry: AuditEntry = {
  id: 'audit-1',
  actorId: 'admin-1',
  entity: 'User',
  entityId: 'user-1',
  action: 'user.approved',
  changes: { status: { from: 'PENDING', to: 'ACTIVE' } },
  createdAt: '2026-12-22T12:00:00.000Z',
  traceId: 'trace-1',
};

function auditResponse(overrides: Partial<AuditListResponse> = {}): AuditListResponse {
  return {
    data: [entry],
    meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    ...overrides,
  };
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user: admin,
    role: admin.role,
    status: admin.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/admin/audit']}>
        <AuthContext.Provider value={auth}>
          <AdminAuditPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  adminMocks.getAdminAudit.mockReset();
  adminMocks.getAdminAudit.mockResolvedValue(auditResponse());
});

afterEach(() => {
  cleanup();
});

describe('AdminAuditPage', () => {
  it('loads audit entries with labels, trace and changes', async () => {
    renderPage();

    expect(await screen.findByText('Пользователь одобрен')).toBeInTheDocument();
    expect(screen.getByText('user.approved')).toBeInTheDocument();
    expect(screen.getAllByText('Пользователь').length).toBeGreaterThan(0);
    expect(screen.getByText('user-1')).toBeInTheDocument();
    expect(screen.getByText('trace-1')).toBeInTheDocument();
    expect(screen.getByText('{"status":{"from":"PENDING","to":"ACTIVE"}}')).toBeInTheDocument();
    expect(screen.getByText('Найдено записей: 1')).toBeInTheDocument();

    expect(adminMocks.getAdminAudit).toHaveBeenCalledWith(
      {
        entity: undefined,
        actorId: undefined,
        from: undefined,
        to: undefined,
        page: 1,
        pageSize: 20,
        sort: 'createdAt',
        direction: 'desc',
      },
      expect.any(AbortSignal),
    );
  });

  it('applies entity, actor and date filters and validates actor UUID', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Пользователь одобрен');

    await user.selectOptions(screen.getByLabelText('Сущность'), 'Document');
    await waitFor(() => {
      expect(adminMocks.getAdminAudit.mock.calls.at(-1)?.[0]).toMatchObject({
        entity: 'Document',
        page: 1,
      });
    });

    await user.type(screen.getByLabelText('ID пользователя'), 'not-uuid');
    await user.click(screen.getByRole('button', { name: 'Найти' }));
    expect(
      await screen.findByText('Укажите корректный ID пользователя (UUID)'),
    ).toBeInTheDocument();

    const callsBeforeValid = adminMocks.getAdminAudit.mock.calls.length;
    const actorInput = screen.getByLabelText('ID пользователя');
    await user.clear(actorInput);
    await user.type(actorInput, '30000000-0000-4000-8000-000000000001');
    fireEvent.change(screen.getByLabelText('С даты'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('По дату'), { target: { value: '2026-12-23' } });
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    await waitFor(() => {
      const params = adminMocks.getAdminAudit.mock.calls.at(-1)?.[0];
      expect(params).toMatchObject({
        entity: 'Document',
        actorId: '30000000-0000-4000-8000-000000000001',
        page: 1,
      });
      expect(params?.from).toBe(new Date('2026-12-01T00:00:00').toISOString());
      expect(params?.to).toBe(new Date('2026-12-24T00:00:00').toISOString());
    });
    expect(adminMocks.getAdminAudit.mock.calls.length).toBeGreaterThan(callsBeforeValid);
  });

  it('paginates audit entries', async () => {
    const user = userEvent.setup();
    adminMocks.getAdminAudit
      .mockResolvedValueOnce(
        auditResponse({ meta: { page: 1, pageSize: 20, total: 30, totalPages: 2 } }),
      )
      .mockResolvedValueOnce(
        auditResponse({
          data: [{ ...entry, id: 'audit-21', action: 'document.uploaded', entity: 'Document' }],
          meta: { page: 2, pageSize: 20, total: 30, totalPages: 2 },
        }),
      );
    renderPage();

    await screen.findByText('Пользователь одобрен');
    expect(screen.getByText('Страница 1 из 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вперёд' }));

    expect(await screen.findByText('Документ загружен')).toBeInTheDocument();
    expect(screen.getByText('Страница 2 из 2')).toBeInTheDocument();
    expect(adminMocks.getAdminAudit.mock.calls.at(-1)?.[0].page).toBe(2);
  });
});
