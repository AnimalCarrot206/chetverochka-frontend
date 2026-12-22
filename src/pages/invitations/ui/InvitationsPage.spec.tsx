import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { Invitation } from '@/features/offers/api/offerApi';
import { InvitationsPage } from './InvitationsPage';

const offerMocks = vi.hoisted(() => ({
  createInvitations: vi.fn(),
  getRequestInvitations: vi.fn(),
  getInvitations: vi.fn(),
  getInvitation: vi.fn(),
  respondInvitation: vi.fn(),
  declineInvitation: vi.fn(),
}));

vi.mock('@/features/offers/api/offerApi', () => offerMocks);

const supplier: User = {
  id: 'sup-user-1',
  email: 'supplier@example.com',
  fullName: 'Иван Поставщик',
  phone: null,
  role: 'SUPPLIER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const invitation: Invitation = {
  id: 'inv-1',
  requestId: 'req-1',
  supplierId: 'sup-1',
  round: 1,
  expiresAt: '2027-01-10T10:00:00.000Z',
  status: 'SENT',
  version: 1,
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
  offers: [],
  supplyAt: null,
  delivery: '0.00',
  terms: null,
  requestTitle: 'Закупка посуды',
  requestDeadline: '2027-01-20T10:00:00.000Z',
  createdAt: '2026-12-22T10:00:00.000Z',
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const auth: AuthContextValue = {
    user: supplier,
    role: supplier.role,
    status: supplier.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/invitations']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/invitations" element={<InvitationsPage />} />
            <Route path="/invitations/:id" element={<div>Страница приглашения</div>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  offerMocks.getInvitations.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('InvitationsPage', () => {
  it('shows only own invitations and opens the selected invitation', async () => {
    const user = userEvent.setup();
    offerMocks.getInvitations.mockResolvedValue({
      data: [invitation],
      meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
    });
    renderPage();

    expect(await screen.findByText('Закупка посуды')).toBeInTheDocument();
    expect(await screen.findAllByText('Ожидает ответа')).toHaveLength(2);
    expect(offerMocks.getInvitations).toHaveBeenCalledWith(
      { page: 1, pageSize: 100 },
      expect.any(AbortSignal),
    );
    await user.click(screen.getByRole('link', { name: 'Перейти к ответу' }));
    expect(await screen.findByText('Страница приглашения')).toBeInTheDocument();
  });

  it('shows an empty state when there are no invitations', async () => {
    offerMocks.getInvitations.mockResolvedValue({
      data: [],
      meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 },
    });
    renderPage();
    expect(await screen.findByText('Приглашений пока нет')).toBeInTheDocument();
  });
});
