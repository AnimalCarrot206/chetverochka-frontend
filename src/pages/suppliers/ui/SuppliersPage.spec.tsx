import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User, UserRole } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  SupplierItem,
  SupplierListResponse,
  SupplierResponse,
  SuppliersParams,
  UpdateSupplierMeRequest,
} from '@/features/suppliers/api/supplierApi';
import { ApiError } from '@/shared/api/client';
import { SuppliersPage } from './SuppliersPage';

const apiMocks = vi.hoisted(() => ({
  getSuppliers:
    vi.fn<(params: SuppliersParams, signal?: AbortSignal) => Promise<SupplierListResponse>>(),
  getSupplierMe: vi.fn<(signal?: AbortSignal) => Promise<SupplierResponse>>(),
  updateSupplierMe: vi.fn<(body: UpdateSupplierMeRequest) => Promise<SupplierResponse>>(),
}));

vi.mock('@/features/suppliers/api/supplierApi', () => apiMocks);

const supplier: SupplierItem = {
  id: 'sup-1',
  name: 'ООО «Поставщик»',
  pickupAddress: 'г. Москва, ул. Складская, д. 1',
  version: 1,
};

function makeUser(role: UserRole): User {
  return {
    id: 'user-1',
    email: 'user@example.com',
    fullName: 'Тестовый Пользователь',
    phone: '+7 900 000-00-00',
    role,
    status: 'ACTIVE',
    verifiedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    version: 1,
    supplier: null,
  };
}

function renderSuppliers(role: UserRole) {
  const user = makeUser(role);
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
      <MemoryRouter initialEntries={['/suppliers']}>
        <AuthContext.Provider value={auth}>
          <SuppliersPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getSuppliers.mockReset();
  apiMocks.getSupplierMe.mockReset();
  apiMocks.updateSupplierMe.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('SuppliersPage', () => {
  it('shows active suppliers with search for a purchaser', async () => {
    const user = userEvent.setup();
    apiMocks.getSuppliers.mockResolvedValue({
      data: [{ id: 'sup-1', name: 'ООО «Поставщик»' }],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
    renderSuppliers('PURCHASER');

    expect(await screen.findByText('ООО «Поставщик»')).toBeInTheDocument();
    expect(screen.getByText('Найдено: 1')).toBeInTheDocument();
    expect(apiMocks.getSupplierMe).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Название поставщика'), 'Поставщик');
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    await waitFor(() => {
      expect(apiMocks.getSuppliers).toHaveBeenLastCalledWith(
        { q: 'Поставщик', page: 1, pageSize: 20 },
        expect.any(AbortSignal),
      );
    });
  });

  it('updates the supplier profile with the current version', async () => {
    const user = userEvent.setup();
    apiMocks.getSupplierMe.mockResolvedValue({ data: supplier });
    apiMocks.updateSupplierMe.mockResolvedValue({
      data: { ...supplier, name: 'ООО «Новый поставщик»', version: 2 },
    });
    renderSuppliers('SUPPLIER');

    const nameInput = await screen.findByLabelText('Название');
    await user.clear(nameInput);
    await user.type(nameInput, 'ООО «Новый поставщик»');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));

    await waitFor(() => {
      expect(apiMocks.updateSupplierMe).toHaveBeenCalledWith({
        version: 1,
        name: 'ООО «Новый поставщик»',
        pickupAddress: 'г. Москва, ул. Складская, д. 1',
      });
    });
    expect(await screen.findByText('Профиль поставщика обновлён.')).toBeInTheDocument();
    expect(apiMocks.getSuppliers).not.toHaveBeenCalled();
  });

  it('keeps entered values on version conflict and refreshes the profile', async () => {
    const user = userEvent.setup();
    apiMocks.getSupplierMe.mockResolvedValueOnce({ data: supplier });
    apiMocks.updateSupplierMe.mockRejectedValueOnce(
      new ApiError(409, 'VERSION_CONFLICT', 'Профиль уже изменён'),
    );
    renderSuppliers('SUPPLIER');

    const streetInput = await screen.findByLabelText('Улица / проспект / переулок');
    expect(streetInput).toHaveValue('ул. Складская');
    await user.clear(streetInput);
    await user.type(streetInput, 'ул. Новая');
    const houseInput = screen.getByLabelText('Дом / корпус');
    await user.clear(houseInput);
    await user.type(houseInput, '2');
    await user.click(screen.getByRole('button', { name: 'Сохранить изменения' }));

    expect(await screen.findByText('Данные уже изменены')).toBeInTheDocument();
    expect(screen.getByLabelText('Улица / проспект / переулок')).toHaveValue('ул. Новая');
    expect(screen.getByLabelText('Дом / корпус')).toHaveValue('2');

    apiMocks.getSupplierMe.mockResolvedValueOnce({
      data: { ...supplier, pickupAddress: 'г. Москва, ул. Актуальная, д. 3', version: 2 },
    });
    await user.click(screen.getByRole('button', { name: 'Обновить данные' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Улица / проспект / переулок')).toHaveValue('ул. Актуальная');
      expect(screen.getByLabelText('Дом / корпус')).toHaveValue('3');
    });
  });
});
