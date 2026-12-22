import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User, UserRole } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  CategoriesParams,
  CategoryItem,
  CategoryListResponse,
  CreateProductRequest,
  ProductItem,
  ProductListResponse,
  ProductResponse,
  ProductsParams,
  UnitItem,
  UnitListResponse,
  UnitsParams,
  UpdateProductRequest,
} from '@/features/catalog/api/catalogApi';
import { ApiError } from '@/shared/api/client';
import { ProductsPage } from './ProductsPage';

const apiMocks = vi.hoisted(() => ({
  getCategories:
    vi.fn<(params: CategoriesParams, signal?: AbortSignal) => Promise<CategoryListResponse>>(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  getUnits: vi.fn<(params: UnitsParams, signal?: AbortSignal) => Promise<UnitListResponse>>(),
  createUnit: vi.fn(),
  updateUnit: vi.fn(),
  getProducts:
    vi.fn<(params: ProductsParams, signal?: AbortSignal) => Promise<ProductListResponse>>(),
  getProduct: vi.fn(),
  createProduct: vi.fn<(body: CreateProductRequest) => Promise<ProductResponse>>(),
  updateProduct: vi.fn<(id: string, body: UpdateProductRequest) => Promise<ProductResponse>>(),
  deleteProduct: vi.fn<(id: string, version: number) => Promise<undefined>>(),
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
const product: ProductItem = {
  id: 'prod-1',
  name: 'Стакан бумажный',
  details: '200 мл',
  categoryId: 'cat-1',
  unitId: 'unit-1',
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

function listResponse<T>(items: T[]): {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
} {
  return {
    data: items,
    meta: { page: 1, pageSize: 20, total: items.length, totalPages: items.length > 0 ? 1 : 0 },
  };
}

function renderProducts(role: UserRole) {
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
      <MemoryRouter initialEntries={['/products']}>
        <AuthContext.Provider value={auth}>
          <ProductsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMocks.getCategories.mockReset();
  apiMocks.getUnits.mockReset();
  apiMocks.getProducts.mockReset();
  apiMocks.createProduct.mockReset();
  apiMocks.updateProduct.mockReset();
  apiMocks.deleteProduct.mockReset();
  apiMocks.getCategories.mockResolvedValue(listResponse([category]));
  apiMocks.getUnits.mockResolvedValue(listResponse([unit]));
  apiMocks.getProducts.mockResolvedValue(listResponse([product]));
});

afterEach(() => {
  cleanup();
});

describe('ProductsPage', () => {
  it('shows the catalog read-only for a supplier', async () => {
    renderProducts('SUPPLIER');

    expect(await screen.findByText('Стакан бумажный')).toBeInTheDocument();
    expect(screen.getByText('200 мл')).toBeInTheDocument();
    expect(screen.getByText('Посуда', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Штука (шт)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Добавить товар' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument();
  });

  it('validates the create form and creates a product for a purchaser', async () => {
    const user = userEvent.setup();
    apiMocks.createProduct.mockResolvedValue({ data: product });
    renderProducts('PURCHASER');

    await screen.findByText('Стакан бумажный');
    await user.click(screen.getByRole('button', { name: 'Добавить товар' }));
    await user.click(screen.getByRole('button', { name: 'Добавить' }));

    expect(screen.getByText('Укажите название товара')).toBeInTheDocument();
    expect(screen.getByText('Выберите категорию', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Выберите единицу измерения', { selector: 'p' })).toBeInTheDocument();
    expect(apiMocks.createProduct).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Название'), 'Стакан бумажный');
    await user.selectOptions(
      screen.getByLabelText('Категория', { selector: '#product-create-category' }),
      'cat-1',
    );
    await user.selectOptions(screen.getByLabelText('Единица измерения'), 'unit-1');
    await user.type(screen.getByLabelText('Описание'), '200 мл');
    await user.click(screen.getByRole('button', { name: 'Добавить' }));

    await waitFor(() => {
      expect(apiMocks.createProduct).toHaveBeenCalledWith({
        name: 'Стакан бумажный',
        categoryId: 'cat-1',
        unitId: 'unit-1',
        details: '200 мл',
      });
    });
    expect(await screen.findByText('Товар добавлен в каталог.')).toBeInTheDocument();
  });

  it('keeps edited values on version conflict and refreshes the product', async () => {
    const user = userEvent.setup();
    apiMocks.updateProduct.mockRejectedValueOnce(
      new ApiError(409, 'VERSION_CONFLICT', 'Товар уже изменён'),
    );
    renderProducts('ADMIN');

    await screen.findByText('Стакан бумажный');
    await user.click(screen.getByRole('button', { name: 'Редактировать' }));
    const nameInput = screen.getByLabelText('Название');
    await user.clear(nameInput);
    await user.type(nameInput, 'Стакан новый');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('Данные уже изменены')).toBeInTheDocument();
    expect(screen.getByLabelText('Название')).toHaveValue('Стакан новый');
    expect(apiMocks.updateProduct).toHaveBeenCalledWith('prod-1', {
      version: 1,
      name: 'Стакан новый',
    });

    apiMocks.getProducts.mockResolvedValueOnce(
      listResponse([{ ...product, name: 'Актуальный стакан', version: 2 }]),
    );
    await user.click(screen.getByRole('button', { name: 'Обновить данные' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Название')).toHaveValue('Актуальный стакан');
    });
  });

  it('shows a refresh action when deleting a product conflicts', async () => {
    const user = userEvent.setup();
    apiMocks.deleteProduct.mockRejectedValue(
      new ApiError(409, 'INVALID_STATE', 'Товар используется в активных заявках'),
    );
    renderProducts('PURCHASER');

    await screen.findByText('Стакан бумажный');
    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    await user.click(screen.getByRole('button', { name: 'Подтвердить удаление' }));

    expect(await screen.findByText('Товар используется в активных заявках')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Обновить список' })).toBeInTheDocument();
    expect(apiMocks.deleteProduct).toHaveBeenCalledWith('prod-1', 1);
  });
});
