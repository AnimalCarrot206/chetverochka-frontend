import { Package, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import {
  useCategoriesQuery,
  useCreateProduct,
  useDeleteProduct,
  useProductsQuery,
  useUnitsQuery,
  useUpdateProduct,
} from '@/features/catalog/api/catalogQueries';
import type { ProductItem } from '@/features/catalog/api/catalogApi';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { ApiError } from '@/shared/api/client';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;

interface ProductFormValues {
  name: string;
  categoryId: string;
  unitId: string;
  details: string;
}

const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: '',
  categoryId: '',
  unitId: '',
  details: '',
};

function validateProductForm(values: ProductFormValues): {
  errors: Partial<Record<keyof ProductFormValues, string>>;
  normalized: ProductFormValues | null;
} {
  const errors: Partial<Record<keyof ProductFormValues, string>> = {};
  const name = values.name.trim();
  const details = values.details.trim();
  if (name === '') errors.name = 'Укажите название товара';
  else if (name.length > 255) errors.name = 'Название не должно превышать 255 символов';
  if (values.categoryId === '') errors.categoryId = 'Выберите категорию';
  if (values.unitId === '') errors.unitId = 'Выберите единицу измерения';
  if (details.length > 1000) errors.details = 'Описание не должно превышать 1000 символов';
  if (Object.keys(errors).length > 0) {
    return { errors, normalized: null };
  }
  return {
    errors,
    normalized: { name, categoryId: values.categoryId, unitId: values.unitId, details },
  };
}

export function ProductsPage() {
  const auth = useAuth();
  const role = auth.user?.role ?? null;
  const canWrite = role === 'PURCHASER' || role === 'ADMIN';

  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM);
  const [createErrors, setCreateErrors] = useState<
    Partial<Record<keyof ProductFormValues, string>>
  >({});
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM);
  const [editErrors, setEditErrors] = useState<Partial<Record<keyof ProductFormValues, string>>>(
    {},
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [editConflict, setEditConflict] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteConflict, setDeleteConflict] = useState(false);

  const [success, setSuccess] = useState<string | null>(null);

  const categoriesQuery = useCategoriesQuery({ pageSize: 100 });
  const unitsQuery = useUnitsQuery({ pageSize: 100 });
  const productsQuery = useProductsQuery({
    categoryId: categoryFilter === '' ? undefined : categoryFilter,
    q: appliedSearch === '' ? undefined : appliedSearch,
    page,
    pageSize: PAGE_SIZE,
  });
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const deleteMutation = useDeleteProduct();

  if (auth.user === null) {
    return null;
  }

  const categories = categoriesQuery.data?.data ?? [];
  const units = unitsQuery.data?.data ?? [];
  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const categoryName = (id: string): string =>
    categories.find((category) => category.id === id)?.name ?? 'Категория';
  const unitLabel = (id: string): string => {
    const unit = units.find((item) => item.id === id);
    return unit === undefined ? 'Ед.' : `${unit.name} (${unit.code})`;
  };

  const categoryOptions = categories.filter(
    (category) =>
      category.active ||
      category.id === createForm.categoryId ||
      category.id === editForm.categoryId,
  );
  const unitOptions = units.filter(
    (unit) => unit.active || unit.id === createForm.unitId || unit.id === editForm.unitId,
  );

  const submitCreate = (): void => {
    setSuccess(null);
    setCreateError(null);
    const validation = validateProductForm(createForm);
    if (validation.normalized === null) {
      setCreateErrors(validation.errors);
      return;
    }
    setCreateErrors({});
    const normalized = validation.normalized;
    createMutation.mutate(
      {
        name: normalized.name,
        categoryId: normalized.categoryId,
        unitId: normalized.unitId,
        details: normalized.details === '' ? null : normalized.details,
      },
      {
        onSuccess: () => {
          setCreateForm(EMPTY_PRODUCT_FORM);
          setShowCreate(false);
          setSuccess('Товар добавлен в каталог.');
          void productsQuery.refetch();
        },
        onError: (error: unknown) => {
          if (error instanceof ApiError && error.status === 400) {
            const serverFields = getServerFieldErrors(error);
            const mapped: Partial<Record<keyof ProductFormValues, string>> = {};
            if (serverFields.name !== undefined) mapped.name = serverFields.name;
            if (serverFields.categoryId !== undefined) mapped.categoryId = serverFields.categoryId;
            if (serverFields.unitId !== undefined) mapped.unitId = serverFields.unitId;
            if (serverFields.details !== undefined) mapped.details = serverFields.details;
            if (Object.keys(mapped).length > 0) {
              setCreateErrors(mapped);
              return;
            }
          }
          setCreateError(errorToMessage(error));
        },
      },
    );
  };

  const startEdit = (product: ProductItem): void => {
    setEditingId(product.id);
    setEditForm({
      name: product.name,
      categoryId: product.categoryId,
      unitId: product.unitId,
      details: product.details ?? '',
    });
    setEditErrors({});
    setEditError(null);
    setEditConflict(false);
    setDeleteError(null);
    setDeletingId(null);
    setSuccess(null);
  };

  const submitEdit = (product: ProductItem): void => {
    setEditError(null);
    setEditConflict(false);
    setSuccess(null);
    const validation = validateProductForm(editForm);
    if (validation.normalized === null) {
      setEditErrors(validation.errors);
      return;
    }
    setEditErrors({});
    const normalized = validation.normalized;
    const body: {
      version: number;
      name?: string;
      categoryId?: string;
      unitId?: string;
      details?: string | null;
    } = { version: product.version };
    if (normalized.name !== product.name) body.name = normalized.name;
    if (normalized.categoryId !== product.categoryId) body.categoryId = normalized.categoryId;
    if (normalized.unitId !== product.unitId) body.unitId = normalized.unitId;
    const nextDetails = normalized.details === '' ? null : normalized.details;
    if (nextDetails !== product.details) body.details = nextDetails;
    if (Object.keys(body).length === 1) {
      setEditError('Изменений нет.');
      return;
    }
    updateMutation.mutate(
      { id: product.id, body },
      {
        onSuccess: () => {
          setEditingId(null);
          setSuccess('Товар обновлён.');
        },
        onError: (error: unknown) => {
          if (
            error instanceof ApiError &&
            error.status === 409 &&
            error.code === 'VERSION_CONFLICT'
          ) {
            setEditConflict(true);
            return;
          }
          if (error instanceof ApiError && error.status === 400) {
            const serverFields = getServerFieldErrors(error);
            const mapped: Partial<Record<keyof ProductFormValues, string>> = {};
            if (serverFields.name !== undefined) mapped.name = serverFields.name;
            if (serverFields.categoryId !== undefined) mapped.categoryId = serverFields.categoryId;
            if (serverFields.unitId !== undefined) mapped.unitId = serverFields.unitId;
            if (serverFields.details !== undefined) mapped.details = serverFields.details;
            if (Object.keys(mapped).length > 0) {
              setEditErrors(mapped);
              return;
            }
          }
          setEditError(errorToMessage(error));
        },
      },
    );
  };

  const refreshProductForEdit = async (productId: string): Promise<void> => {
    const result = await productsQuery.refetch();
    const fresh = result.data?.data.find((item) => item.id === productId);
    if (fresh !== undefined) {
      setEditForm({
        name: fresh.name,
        categoryId: fresh.categoryId,
        unitId: fresh.unitId,
        details: fresh.details ?? '',
      });
      setEditConflict(false);
      setEditError(null);
      setEditErrors({});
    }
  };

  const confirmDelete = (product: ProductItem): void => {
    setDeleteError(null);
    setDeleteConflict(false);
    setSuccess(null);
    deleteMutation.mutate(
      { id: product.id, version: product.version },
      {
        onSuccess: () => {
          setDeletingId(null);
          setSuccess('Товар удалён из каталога.');
          if (editingId === product.id) {
            setEditingId(null);
          }
        },
        onError: (error: unknown) => {
          setDeleteError(errorToMessage(error));
          if (error instanceof ApiError && error.status === 409) {
            setDeleteConflict(true);
          }
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Каталог товаров</h1>
          <p className="text-sm text-muted-foreground">
            {canWrite
              ? 'Просмотр, добавление и редактирование товаров для заявок.'
              : 'Просмотр каталога товаров для подготовки заявок.'}
          </p>
        </div>
        {canWrite ? (
          <Button
            type="button"
            onClick={() => {
              setShowCreate((value) => !value);
              setCreateError(null);
              setCreateErrors({});
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {showCreate ? 'Скрыть форму' : 'Добавить товар'}
          </Button>
        ) : null}
      </header>

      {success !== null ? <AuthAlert variant="success">{success}</AuthAlert> : null}

      {showCreate && canWrite ? (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Новый товар</CardTitle>
            <CardDescription>
              Категория и единица измерения выбираются из справочников.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-w-0 flex-col gap-4">
            {createError !== null ? <AuthAlert variant="error">{createError}</AuthAlert> : null}
            <form
              className="flex min-w-0 flex-col gap-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submitCreate();
              }}
            >
              <FormField id="product-create-name" label="Название" error={createErrors.name}>
                <input
                  id="product-create-name"
                  type="text"
                  className={controlClassName}
                  maxLength={255}
                  value={createForm.name}
                  aria-invalid={createErrors.name !== undefined ? true : undefined}
                  onChange={(event) => {
                    setCreateForm({ ...createForm, name: event.target.value });
                    setCreateErrors({ ...createErrors, name: undefined });
                    setCreateError(null);
                  }}
                />
              </FormField>
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  id="product-create-category"
                  label="Категория"
                  error={createErrors.categoryId}
                >
                  <select
                    id="product-create-category"
                    className={controlClassName}
                    value={createForm.categoryId}
                    aria-invalid={createErrors.categoryId !== undefined ? true : undefined}
                    onChange={(event) => {
                      setCreateForm({ ...createForm, categoryId: event.target.value });
                      setCreateErrors({ ...createErrors, categoryId: undefined });
                      setCreateError(null);
                    }}
                  >
                    <option value="">Выберите категорию</option>
                    {categoryOptions.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                        {category.active ? '' : ' (неактивна)'}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  id="product-create-unit"
                  label="Единица измерения"
                  error={createErrors.unitId}
                >
                  <select
                    id="product-create-unit"
                    className={controlClassName}
                    value={createForm.unitId}
                    aria-invalid={createErrors.unitId !== undefined ? true : undefined}
                    onChange={(event) => {
                      setCreateForm({ ...createForm, unitId: event.target.value });
                      setCreateErrors({ ...createErrors, unitId: undefined });
                      setCreateError(null);
                    }}
                  >
                    <option value="">Выберите единицу</option>
                    {unitOptions.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name} ({unit.code}){unit.active ? '' : ' (неактивна)'}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              <FormField id="product-create-details" label="Описание" error={createErrors.details}>
                <textarea
                  id="product-create-details"
                  rows={2}
                  maxLength={1000}
                  className={controlClassName}
                  value={createForm.details}
                  aria-invalid={createErrors.details !== undefined ? true : undefined}
                  onChange={(event) => {
                    setCreateForm({ ...createForm, details: event.target.value });
                    setCreateErrors({ ...createErrors, details: undefined });
                    setCreateError(null);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Сохраняем…' : 'Добавить'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={createMutation.isPending}
                  onClick={() => {
                    setShowCreate(false);
                    setCreateForm(EMPTY_PRODUCT_FORM);
                    setCreateErrors({});
                    setCreateError(null);
                  }}
                >
                  Отмена
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>Категория и поиск по названию или описанию.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <FormField id="products-filter-category" label="Категория">
              <select
                id="products-filter-category"
                className={controlClassName}
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все категории</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="products-filter-q" label="Поиск">
              <input
                id="products-filter-q"
                type="search"
                className={controlClassName}
                placeholder="Название или описание"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                }}
              />
            </FormField>
            <div className="flex items-end gap-2">
              <Button type="submit">Найти</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCategoryFilter('');
                  setSearchInput('');
                  setAppliedSearch('');
                  setPage(1);
                }}
              >
                Сбросить
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {productsQuery.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем каталог…
          </CardContent>
        </Card>
      ) : null}

      {productsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить каталог</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">{errorToMessage(productsQuery.error)}</p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void productsQuery.refetch()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {productsQuery.isSuccess && products.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <Package className="size-6" aria-hidden="true" />
          <p>
            {appliedSearch !== '' || categoryFilter !== ''
              ? 'Товары не найдены. Измените фильтры.'
              : 'Каталог пока пуст.'}
          </p>
        </div>
      ) : null}

      {products.length > 0 && meta !== undefined ? (
        <>
          <p className="text-sm text-muted-foreground">Найдено: {meta.total}</p>
          <ul className="flex min-w-0 flex-col gap-3">
            {products.map((product) => {
              const isEditing = editingId === product.id;
              return (
                <li key={product.id} className="min-w-0">
                  <Card className="min-w-0">
                    <CardContent className="flex min-w-0 flex-col gap-3 p-4">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="break-words text-sm font-semibold">{product.name}</span>
                          {product.details !== null ? (
                            <span className="break-words text-sm text-muted-foreground">
                              {product.details}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="secondary">{categoryName(product.categoryId)}</Badge>
                          <Badge variant="secondary">{unitLabel(product.unitId)}</Badge>
                        </div>
                      </div>

                      {canWrite && !isEditing ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              startEdit(product);
                            }}
                          >
                            Редактировать
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setDeletingId(product.id);
                              setDeleteError(null);
                              setDeleteConflict(false);
                              setEditError(null);
                              setSuccess(null);
                            }}
                          >
                            Удалить
                          </Button>
                        </div>
                      ) : null}

                      {isEditing ? (
                        <form
                          className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-background p-3"
                          noValidate
                          onSubmit={(event) => {
                            event.preventDefault();
                            submitEdit(product);
                          }}
                        >
                          {editError !== null ? (
                            <AuthAlert variant="error">{editError}</AuthAlert>
                          ) : null}
                          {editConflict ? (
                            <AuthAlert variant="warning" title="Данные уже изменены">
                              <p>
                                Введённые значения сохранены. Обновите товар и повторите сохранение.
                              </p>
                              <div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void refreshProductForEdit(product.id)}
                                >
                                  <RefreshCw className="size-4" aria-hidden="true" />
                                  Обновить данные
                                </Button>
                              </div>
                            </AuthAlert>
                          ) : null}
                          <FormField
                            id={`product-edit-name-${product.id}`}
                            label="Название"
                            error={editErrors.name}
                          >
                            <input
                              id={`product-edit-name-${product.id}`}
                              type="text"
                              className={controlClassName}
                              maxLength={255}
                              value={editForm.name}
                              aria-invalid={editErrors.name !== undefined ? true : undefined}
                              onChange={(event) => {
                                setEditForm({ ...editForm, name: event.target.value });
                                setEditErrors({ ...editErrors, name: undefined });
                                setEditError(null);
                              }}
                            />
                          </FormField>
                          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                            <FormField
                              id={`product-edit-category-${product.id}`}
                              label="Категория"
                              error={editErrors.categoryId}
                            >
                              <select
                                id={`product-edit-category-${product.id}`}
                                className={controlClassName}
                                value={editForm.categoryId}
                                aria-invalid={
                                  editErrors.categoryId !== undefined ? true : undefined
                                }
                                onChange={(event) => {
                                  setEditForm({ ...editForm, categoryId: event.target.value });
                                  setEditErrors({ ...editErrors, categoryId: undefined });
                                  setEditError(null);
                                }}
                              >
                                {categoryOptions.map((category) => (
                                  <option key={category.id} value={category.id}>
                                    {category.name}
                                    {category.active ? '' : ' (неактивна)'}
                                  </option>
                                ))}
                              </select>
                            </FormField>
                            <FormField
                              id={`product-edit-unit-${product.id}`}
                              label="Единица измерения"
                              error={editErrors.unitId}
                            >
                              <select
                                id={`product-edit-unit-${product.id}`}
                                className={controlClassName}
                                value={editForm.unitId}
                                aria-invalid={editErrors.unitId !== undefined ? true : undefined}
                                onChange={(event) => {
                                  setEditForm({ ...editForm, unitId: event.target.value });
                                  setEditErrors({ ...editErrors, unitId: undefined });
                                  setEditError(null);
                                }}
                              >
                                {unitOptions.map((unit) => (
                                  <option key={unit.id} value={unit.id}>
                                    {unit.name} ({unit.code}){unit.active ? '' : ' (неактивна)'}
                                  </option>
                                ))}
                              </select>
                            </FormField>
                          </div>
                          <FormField
                            id={`product-edit-details-${product.id}`}
                            label="Описание"
                            error={editErrors.details}
                          >
                            <textarea
                              id={`product-edit-details-${product.id}`}
                              rows={2}
                              maxLength={1000}
                              className={controlClassName}
                              value={editForm.details}
                              aria-invalid={editErrors.details !== undefined ? true : undefined}
                              onChange={(event) => {
                                setEditForm({ ...editForm, details: event.target.value });
                                setEditErrors({ ...editErrors, details: undefined });
                                setEditError(null);
                              }}
                            />
                          </FormField>
                          <div className="flex flex-wrap gap-2">
                            <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                              {updateMutation.isPending ? 'Сохраняем…' : 'Сохранить'}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={updateMutation.isPending}
                              onClick={() => {
                                setEditingId(null);
                                setEditErrors({});
                                setEditError(null);
                                setEditConflict(false);
                              }}
                            >
                              Отмена
                            </Button>
                          </div>
                        </form>
                      ) : null}

                      {deletingId === product.id ? (
                        <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                          <p>
                            Удалить товар «{product.name}»? Он перестанет отображаться в каталоге.
                          </p>
                          {deleteError !== null ? (
                            <AuthAlert variant="error">
                              <p>{deleteError}</p>
                              {deleteConflict ? (
                                <div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void productsQuery.refetch()}
                                  >
                                    <RefreshCw className="size-4" aria-hidden="true" />
                                    Обновить список
                                  </Button>
                                </div>
                              ) : null}
                            </AuthAlert>
                          ) : null}
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={deleteMutation.isPending}
                              onClick={() => {
                                confirmDelete(product);
                              }}
                            >
                              {deleteMutation.isPending ? 'Удаляем…' : 'Подтвердить удаление'}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={deleteMutation.isPending}
                              onClick={() => {
                                setDeletingId(null);
                                setDeleteError(null);
                                setDeleteConflict(false);
                              }}
                            >
                              Отмена
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
          {meta.totalPages > 1 ? (
            <nav aria-label="Страницы товаров" className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage((value) => Math.max(1, value - 1));
                }}
              >
                Назад
              </Button>
              <span className="text-sm text-muted-foreground">
                Страница {meta.page} из {meta.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => {
                  setPage((value) => value + 1);
                }}
              >
                Вперёд
              </Button>
            </nav>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
