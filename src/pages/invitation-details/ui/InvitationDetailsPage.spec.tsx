import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type { Invitation } from '@/features/offers/api/offerApi';
import { ApiError } from '@/shared/api/client';
import { dateTimeLocalToIso } from '@/shared/lib/datetime';
import { InvitationDetailsPage } from './InvitationDetailsPage';

const offerMocks = vi.hoisted(() => ({
  createInvitations: vi.fn(),
  getRequestInvitations: vi.fn(),
  getInvitations: vi.fn(),
  getInvitation: vi.fn(),
  respondInvitation: vi.fn(),
  declineInvitation: vi.fn(),
}));

vi.mock('@/features/offers/api/offerApi', () => offerMocks);

const catalogMocks = vi.hoisted(() => ({
  getUnits: vi.fn(),
}));

vi.mock('@/features/catalog/api/catalogApi', () => ({
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  ...catalogMocks,
  getProducts: vi.fn(),
  getProduct: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));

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
    {
      id: 'item-2',
      productId: null,
      name: 'Салфетки',
      categoryId: 'cat-1',
      unitId: 'unit-1',
      details: null,
      quantity: '100.000',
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
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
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
      <MemoryRouter initialEntries={['/invitations/inv-1']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/invitations/:id" element={<InvitationDetailsPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  offerMocks.getInvitation.mockReset();
  offerMocks.respondInvitation.mockReset();
  offerMocks.declineInvitation.mockReset();
  offerMocks.getInvitation.mockResolvedValue({ data: invitation });
  offerMocks.respondInvitation.mockResolvedValue({
    data: { ...invitation, status: 'ANSWERED', version: 2 },
  });
  offerMocks.declineInvitation.mockResolvedValue({
    data: { ...invitation, status: 'DECLINED', version: 2 },
  });
  catalogMocks.getUnits.mockResolvedValue({
    data: [
      { id: 'unit-1', code: 'шт', name: 'Штука', fractional: false, active: true, version: 1 },
    ],
    meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
  });
});

afterEach(() => {
  cleanup();
});

describe('InvitationDetailsPage', () => {
  it('submits prices for selected items, delivery, supplyAt and terms', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Закупка посуды')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Включить позицию Салфетки'));
    await user.type(screen.getByLabelText('Цена для позиции Стаканы'), '125.50');
    const delivery = screen.getByLabelText('Стоимость доставки на всё предложение');
    await user.clear(delivery);
    await user.type(delivery, '100.00');
    await user.type(screen.getByLabelText('Срок готовности'), '2027-01-15T10:00');
    await user.type(screen.getByLabelText('Условия предложения'), 'Самовывоз');
    await user.click(screen.getByRole('button', { name: 'Отправить предложение' }));

    await waitFor(() => {
      expect(offerMocks.respondInvitation).toHaveBeenCalledWith('inv-1', {
        version: 1,
        lines: [{ itemId: 'item-1', price: '125.50' }],
        delivery: '100.00',
        supplyAt: dateTimeLocalToIso('2027-01-15T10:00'),
        terms: 'Самовывоз',
      });
    });
    expect(await screen.findByText(/Ответ отправлен/)).toBeInTheDocument();
  });

  it('shows INVITE_EXPIRED error from the server and allows declining', async () => {
    const user = userEvent.setup();
    offerMocks.respondInvitation.mockRejectedValue(
      new ApiError(422, 'INVITE_EXPIRED', 'Срок ответа на приглашение истёк'),
    );
    renderPage();

    await screen.findByText('Закупка посуды');
    await user.click(screen.getByLabelText('Включить позицию Салфетки'));
    await user.type(screen.getByLabelText('Цена для позиции Стаканы'), '10.00');
    const supplyAt = screen.getByLabelText('Срок готовности');
    await user.type(supplyAt, '2027-01-15T10:00');
    await user.click(screen.getByRole('button', { name: 'Отправить предложение' }));
    expect(await screen.findByText('Срок ответа на приглашение истёк')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Отказаться от участия' }));
    await user.type(screen.getByLabelText('Причина отказа (необязательно)'), 'Нет мощностей');
    await user.click(screen.getByRole('button', { name: 'Подтвердить отказ' }));
    await waitFor(() => {
      expect(offerMocks.declineInvitation).toHaveBeenCalledWith('inv-1', {
        version: 1,
        reason: 'Нет мощностей',
      });
    });
  });

  it('shows own answered offers in read-only mode', async () => {
    offerMocks.getInvitation.mockResolvedValue({
      data: {
        ...invitation,
        status: 'ANSWERED',
        version: 2,
        delivery: '100.00',
        supplyAt: '2027-01-15T10:00:00.000Z',
        terms: 'Самовывоз',
        offers: [{ id: 'offer-1', itemId: 'item-1', price: '125.50' }],
      },
    });
    renderPage();
    expect(await screen.findByText(/Доставка:/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отправить предложение' })).not.toBeInTheDocument();
    expect(screen.getAllByText(/125,50/).length).toBeGreaterThan(0);
  });
});
