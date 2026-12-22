import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  CategoriesParams,
  CategoryItem,
  CategoryListResponse,
  CategoryResponse,
  CreateCategoryRequest,
  CreateUnitRequest,
  UnitItem,
  UnitListResponse,
  UnitsParams,
  UnitResponse,
  UpdateCategoryRequest,
  UpdateUnitRequest,
} from '@/features/catalog/api/catalogApi';
import { ApiError } from '@/shared/api/client';
import { AdminCatalogPage } from './AdminCatalogPage';

const apiMocks = vi.hoisted(() => ({
  getCategories:
    vi.fn<(params: CategoriesParams, signal?: AbortSignal) => Promise<CategoryListResponse>>(),
  createCategory: vi.fn<(body: CreateCategoryRequest) => Promise<CategoryResponse>>(),
  updateCategory: vi.fn<(id: string, body: UpdateCategoryRequest) => Promise<CategoryResponse>>(),
  getUnits: vi.fn<(params: UnitsParams, signal?: AbortSignal) => Promise<UnitListResponse>>(),
  createUnit: vi.fn<(body: CreateUnitRequest) => Promise<UnitResponse>>(),
  updateUnit: vi.fn<(id: string, body: UpdateUnitRequest) => Promise<UnitResponse>>(),
  getProducts: vi.fn(),
  getProduct: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));

vi.mock('@/features/catalog/api/catalogApi', () => apiMocks);

const category: CategoryItem = { id: 'cat-1', name: 'Посуда', active: true, version: 1 };
const unit: UnitItem = {
  id: 'unit-1',
  code: 'шт',
  name: 'Штука',
  fractional: false,
  active: true,
  version: 1,
};

function listResponse<T>(items: T[]): {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
} {
  return {
    data: items,
    meta: { page: 1, pageSize: 100, total: items.length, totalPages: items.length > 0 ? 1 : 0 },
  };
}

const admin: User = {
  id: 'admin-1',
  email: 'admin@example.com',
  fullName: 'Администратор',
  phone: '+7 900 000-00-00',
  role: 'ADMIN',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

function renderAdminCatalog() {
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
      <MemoryRouter initialEntries={['/admin/catalog']}>
        <AuthContext.Provider value={auth}>
          <AdminCatalogPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getCategories.mockReset();
  apiMocks.createCategory.mockReset();
  apiMocks.updateCategory.mockReset();
  apiMocks.getUnits.mockReset();
  apiMocks.createUnit.mockReset();
  apiMocks.updateUnit.mockReset();
  apiMocks.getCategories.mockResolvedValue(listResponse([category]));
  apiMocks.getUnits.mockResolvedValue(listResponse([unit]));
});

afterEach(() => {
  cleanup();
});

describe('AdminCatalogPage', () => {
  it('validates and creates a category', async () => {
    const user = userEvent.setup();
    apiMocks.createCategory.mockResolvedValue({
      data: { id: 'cat-2', name: 'Мебель', active: true, version: 1 },
    });
    renderAdminCatalog();

    expect(await screen.findByText('Посуда')).toBeInTheDocument();
    expect(screen.getByText('Штука')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Добавить категорию' }));
    await user.click(screen.getByRole('button', { name: 'Создать' }));

    expect(screen.getByText('Укажите название категории')).toBeInTheDocument();
    expect(apiMocks.createCategory).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Название категории'), 'Мебель');
    await user.click(screen.getByRole('button', { name: 'Создать' }));

    await waitFor(() => {
      expect(apiMocks.createCategory).toHaveBeenCalledWith({ name: 'Мебель' });
    });
    expect(await screen.findByText('Категория добавлена.')).toBeInTheDocument();
  });

  it('keeps category changes on version conflict and refreshes it', async () => {
    const user = userEvent.setup();
    apiMocks.updateCategory.mockRejectedValueOnce(
      new ApiError(409, 'VERSION_CONFLICT', 'Категория уже изменена'),
    );
    renderAdminCatalog();

    await screen.findByText('Посуда');
    const editButtons = screen.getAllByRole('button', { name: 'Редактировать' });
    const categoryEditButton = editButtons[0];
    if (categoryEditButton === undefined) {
      throw new Error('Кнопка редактирования категории не найдена');
    }
    await user.click(categoryEditButton);
    const nameInput = screen.getByLabelText('Название категории');
    await user.clear(nameInput);
    await user.type(nameInput, 'Посуда новая');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Данные уже изменены')).toBeInTheDocument();
    expect(screen.getByLabelText('Название категории')).toHaveValue('Посуда новая');
    expect(apiMocks.updateCategory).toHaveBeenCalledWith('cat-1', {
      version: 1,
      name: 'Посуда новая',
      active: true,
    });

    apiMocks.getCategories.mockResolvedValueOnce(
      listResponse([{ ...category, name: 'Актуальная посуда', version: 2 }]),
    );
    await user.click(screen.getByRole('button', { name: 'Обновить данные' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Название категории')).toHaveValue('Актуальная посуда');
    });
  });

  it('creates a unit and edits only the mutable unit fields', async () => {
    const user = userEvent.setup();
    apiMocks.createUnit.mockResolvedValue({
      data: {
        id: 'unit-2',
        code: 'кг',
        name: 'Килограмм',
        fractional: true,
        active: true,
        version: 1,
      },
    });
    apiMocks.updateUnit.mockResolvedValue({
      data: { ...unit, name: 'Штука новая', version: 2 },
    });
    renderAdminCatalog();

    await screen.findByText('Штука');
    await user.click(screen.getByRole('button', { name: 'Добавить единицу' }));
    await user.type(screen.getByLabelText('Код'), 'кг');
    await user.type(screen.getByLabelText('Название'), 'Килограмм');
    await user.click(screen.getByRole('checkbox', { name: 'Дробная единица измерения' }));
    await user.click(screen.getByRole('button', { name: 'Создать' }));

    await waitFor(() => {
      expect(apiMocks.createUnit).toHaveBeenCalledWith({
        code: 'кг',
        name: 'Килограмм',
        fractional: true,
      });
    });
    expect(await screen.findByText('Единица измерения добавлена.')).toBeInTheDocument();

    const editButtons = screen.getAllByRole('button', { name: 'Редактировать' });
    const unitEditButton = editButtons[1];
    if (unitEditButton === undefined) {
      throw new Error('Кнопка редактирования единицы не найдена');
    }
    await user.click(unitEditButton);

    expect(
      screen.getByText('Код и дробность у существующей единицы изменить нельзя.'),
    ).toBeInTheDocument();
    expect(screen.getByText('шт', { selector: 'dd' })).toBeInTheDocument();
    const unitNameInput = screen.getByLabelText('Название');
    await user.clear(unitNameInput);
    await user.type(unitNameInput, 'Штука новая');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(apiMocks.updateUnit).toHaveBeenCalledWith('unit-1', {
        version: 1,
        name: 'Штука новая',
        active: true,
      });
    });
  });
});
