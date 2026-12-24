import { Plus, RefreshCw, Tags } from 'lucide-react';
import { useState } from 'react';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import {
  useCategoriesQuery,
  useCreateCategory,
  useCreateUnit,
  useUnitsQuery,
  useUpdateCategory,
  useUpdateUnit,
} from '@/features/catalog/api/catalogQueries';
import type { CategoryItem, UnitItem } from '@/features/catalog/api/catalogApi';
import { ApiError } from '@/shared/api/client';
import { Badge } from '@/shared/ui/badge';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

function CategoriesSection() {
  const query = useCategoriesQuery({ pageSize: 100 });
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createFieldError, setCreateFieldError] = useState<string | undefined>(undefined);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFieldError, setEditFieldError] = useState<string | undefined>(undefined);
  const [editConflict, setEditConflict] = useState(false);

  const [success, setSuccess] = useState<string | null>(null);

  const categories = query.data?.data ?? [];

  const submitCreate = (): void => {
    setCreateError(null);
    setSuccess(null);
    const name = newName.trim();
    if (name === '') {
      setCreateFieldError('Укажите название категории');
      return;
    }
    if (name.length > 255) {
      setCreateFieldError('Название не должно превышать 255 символов');
      return;
    }
    setCreateFieldError(undefined);
    createMutation.mutate(
      { name },
      {
        onSuccess: () => {
          setNewName('');
          setShowCreate(false);
          setSuccess('Категория добавлена.');
          void query.refetch();
        },
        onError: (error: unknown) => {
          if (error instanceof ApiError && error.status === 400) {
            const fields = getServerFieldErrors(error);
            if (fields.name !== undefined) {
              setCreateFieldError(fields.name);
              return;
            }
          }
          setCreateError(errorToMessage(error));
        },
      },
    );
  };

  const startEdit = (category: CategoryItem): void => {
    setEditingId(category.id);
    setEditName(category.name);
    setEditActive(category.active);
    setEditError(null);
    setEditFieldError(undefined);
    setEditConflict(false);
    setSuccess(null);
  };

  const submitEdit = (category: CategoryItem): void => {
    setEditError(null);
    setEditConflict(false);
    setSuccess(null);
    const name = editName.trim();
    if (name === '') {
      setEditFieldError('Укажите название категории');
      return;
    }
    if (name.length > 255) {
      setEditFieldError('Название не должно превышать 255 символов');
      return;
    }
    setEditFieldError(undefined);
    updateMutation.mutate(
      { id: category.id, body: { version: category.version, name, active: editActive } },
      {
        onSuccess: () => {
          setEditingId(null);
          setSuccess('Категория обновлена.');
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
            const fields = getServerFieldErrors(error);
            if (fields.name !== undefined) {
              setEditFieldError(fields.name);
              return;
            }
          }
          setEditError(errorToMessage(error));
        },
      },
    );
  };

  const refreshEdit = async (categoryId: string): Promise<void> => {
    const result = await query.refetch();
    const fresh = result.data?.data.find((category) => category.id === categoryId);
    if (fresh !== undefined) {
      setEditName(fresh.name);
      setEditActive(fresh.active);
      setEditConflict(false);
      setEditError(null);
      setEditFieldError(undefined);
    }
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <CardTitle>Категории</CardTitle>
          <CardDescription>Названия и активность категорий товаров.</CardDescription>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setShowCreate((value) => !value);
            setCreateError(null);
            setCreateFieldError(undefined);
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {showCreate ? 'Скрыть' : 'Добавить категорию'}
        </Button>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        {success !== null ? <AuthAlert variant="success">{success}</AuthAlert> : null}

        {showCreate ? (
          <form
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-background p-3"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submitCreate();
            }}
          >
            {createError !== null ? <AuthAlert variant="error">{createError}</AuthAlert> : null}
            <FormField id="category-new-name" label="Название категории" error={createFieldError}>
              <input
                id="category-new-name"
                type="text"
                className={controlClassName}
                maxLength={255}
                value={newName}
                aria-invalid={createFieldError !== undefined ? true : undefined}
                onChange={(event) => {
                  setNewName(event.target.value);
                  setCreateFieldError(undefined);
                  setCreateError(null);
                }}
              />
            </FormField>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Сохраняем…' : 'Создать'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowCreate(false);
                  setNewName('');
                  setCreateError(null);
                  setCreateFieldError(undefined);
                }}
              >
                Отмена
              </Button>
            </div>
          </form>
        ) : null}

        {query.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем категории…
          </p>
        ) : null}

        {query.isError ? (
          <div className="flex flex-col gap-2 text-sm">
            <p role="alert">{errorToMessage(query.error)}</p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </div>
        ) : null}

        {query.isSuccess && categories.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            Категорий пока нет.
          </p>
        ) : null}

        {categories.length > 0 ? (
          <ul className="flex min-w-0 flex-col gap-2">
            {categories.map((category) => {
              const isEditing = editingId === category.id;
              return (
                <li
                  key={category.id}
                  className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3"
                >
                  {isEditing ? (
                    <form
                      className="flex min-w-0 flex-col gap-3"
                      noValidate
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitEdit(category);
                      }}
                    >
                      {editError !== null ? (
                        <AuthAlert variant="error">{editError}</AuthAlert>
                      ) : null}
                      {editConflict ? (
                        <AuthAlert variant="warning" title="Данные уже изменены">
                          <p>
                            Введённые значения сохранены. Обновите категорию и повторите сохранение.
                          </p>
                          <div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void refreshEdit(category.id)}
                            >
                              <RefreshCw className="size-4" aria-hidden="true" />
                              Обновить данные
                            </Button>
                          </div>
                        </AuthAlert>
                      ) : null}
                      <FormField
                        id={`category-edit-name-${category.id}`}
                        label="Название категории"
                        error={editFieldError}
                      >
                        <input
                          id={`category-edit-name-${category.id}`}
                          type="text"
                          className={controlClassName}
                          maxLength={255}
                          value={editName}
                          aria-invalid={editFieldError !== undefined ? true : undefined}
                          onChange={(event) => {
                            setEditName(event.target.value);
                            setEditFieldError(undefined);
                            setEditError(null);
                          }}
                        />
                      </FormField>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={editActive}
                          onChange={(event) => {
                            setEditActive(event.target.checked);
                            setEditError(null);
                          }}
                        />
                        Категория активна
                      </label>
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
                            setEditError(null);
                            setEditFieldError(undefined);
                            setEditConflict(false);
                          }}
                        >
                          Отмена
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="break-words text-sm font-medium">{category.name}</span>
                        <StatusBadge
                          status={category.active ? 'ACTIVE' : 'INACTIVE'}
                          label={category.active ? 'Активна' : 'Неактивна'}
                        />
                        <span className="text-xs text-muted-foreground">
                          версия {category.version}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          startEdit(category);
                        }}
                      >
                        Редактировать
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}

function UnitsSection() {
  const query = useUnitsQuery({ pageSize: 100 });
  const createMutation = useCreateUnit();
  const updateMutation = useUpdateUnit();

  const [showCreate, setShowCreate] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newFractional, setNewFractional] = useState(false);
  const [createErrors, setCreateErrors] = useState<{
    code?: string;
    name?: string;
    fractional?: string;
  }>({});
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFieldError, setEditFieldError] = useState<string | undefined>(undefined);
  const [editConflict, setEditConflict] = useState(false);

  const [success, setSuccess] = useState<string | null>(null);

  const units = query.data?.data ?? [];

  const submitCreate = (): void => {
    setCreateError(null);
    setSuccess(null);
    const code = newCode.trim();
    const name = newName.trim();
    const errors: { code?: string; name?: string } = {};
    if (code === '') errors.code = 'Укажите код единицы';
    else if (code.length > 20) errors.code = 'Код не должен превышать 20 символов';
    if (name === '') errors.name = 'Укажите название единицы';
    else if (name.length > 100) errors.name = 'Название не должно превышать 100 символов';
    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors);
      return;
    }
    setCreateErrors({});
    createMutation.mutate(
      { code, name, fractional: newFractional },
      {
        onSuccess: () => {
          setNewCode('');
          setNewName('');
          setNewFractional(false);
          setShowCreate(false);
          setSuccess('Единица измерения добавлена.');
          void query.refetch();
        },
        onError: (error: unknown) => {
          if (error instanceof ApiError && error.status === 400) {
            const fields = getServerFieldErrors(error);
            const mapped: { code?: string; name?: string; fractional?: string } = {};
            if (fields.code !== undefined) mapped.code = fields.code;
            if (fields.name !== undefined) mapped.name = fields.name;
            if (fields.fractional !== undefined) mapped.fractional = fields.fractional;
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

  const startEdit = (unit: UnitItem): void => {
    setEditingId(unit.id);
    setEditName(unit.name);
    setEditActive(unit.active);
    setEditError(null);
    setEditFieldError(undefined);
    setEditConflict(false);
    setSuccess(null);
  };

  const submitEdit = (unit: UnitItem): void => {
    setEditError(null);
    setEditConflict(false);
    setSuccess(null);
    const name = editName.trim();
    if (name === '') {
      setEditFieldError('Укажите название единицы');
      return;
    }
    if (name.length > 100) {
      setEditFieldError('Название не должно превышать 100 символов');
      return;
    }
    setEditFieldError(undefined);
    updateMutation.mutate(
      { id: unit.id, body: { version: unit.version, name, active: editActive } },
      {
        onSuccess: () => {
          setEditingId(null);
          setSuccess('Единица измерения обновлена.');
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
            const fields = getServerFieldErrors(error);
            if (fields.name !== undefined) {
              setEditFieldError(fields.name);
              return;
            }
          }
          setEditError(errorToMessage(error));
        },
      },
    );
  };

  const refreshEdit = async (unitId: string): Promise<void> => {
    const result = await query.refetch();
    const fresh = result.data?.data.find((unit) => unit.id === unitId);
    if (fresh !== undefined) {
      setEditName(fresh.name);
      setEditActive(fresh.active);
      setEditConflict(false);
      setEditError(null);
      setEditFieldError(undefined);
    }
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <CardTitle>Единицы измерения</CardTitle>
          <CardDescription>
            Код и признак дробности задаются при создании и далее неизменяемы.
          </CardDescription>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setShowCreate((value) => !value);
            setCreateError(null);
            setCreateErrors({});
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {showCreate ? 'Скрыть' : 'Добавить единицу'}
        </Button>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        {success !== null ? <AuthAlert variant="success">{success}</AuthAlert> : null}

        {showCreate ? (
          <form
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-background p-3"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submitCreate();
            }}
          >
            {createError !== null ? <AuthAlert variant="error">{createError}</AuthAlert> : null}
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[10rem_1fr]">
              <FormField id="unit-new-code" label="Код" error={createErrors.code}>
                <input
                  id="unit-new-code"
                  type="text"
                  className={controlClassName}
                  maxLength={20}
                  placeholder="шт"
                  value={newCode}
                  aria-invalid={createErrors.code !== undefined ? true : undefined}
                  onChange={(event) => {
                    setNewCode(event.target.value);
                    setCreateErrors({ ...createErrors, code: undefined });
                    setCreateError(null);
                  }}
                />
              </FormField>
              <FormField id="unit-new-name" label="Название" error={createErrors.name}>
                <input
                  id="unit-new-name"
                  type="text"
                  className={controlClassName}
                  maxLength={100}
                  placeholder="Штука"
                  value={newName}
                  aria-invalid={createErrors.name !== undefined ? true : undefined}
                  onChange={(event) => {
                    setNewName(event.target.value);
                    setCreateErrors({ ...createErrors, name: undefined });
                    setCreateError(null);
                  }}
                />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={newFractional}
                onChange={(event) => {
                  setNewFractional(event.target.checked);
                }}
              />
              Дробная единица измерения
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Сохраняем…' : 'Создать'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowCreate(false);
                  setNewCode('');
                  setNewName('');
                  setNewFractional(false);
                  setCreateErrors({});
                  setCreateError(null);
                }}
              >
                Отмена
              </Button>
            </div>
          </form>
        ) : null}

        {query.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем единицы измерения…
          </p>
        ) : null}

        {query.isError ? (
          <div className="flex flex-col gap-2 text-sm">
            <p role="alert">{errorToMessage(query.error)}</p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </div>
        ) : null}

        {query.isSuccess && units.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            Единиц измерения пока нет.
          </p>
        ) : null}

        {units.length > 0 ? (
          <ul className="flex min-w-0 flex-col gap-2">
            {units.map((unit) => {
              const isEditing = editingId === unit.id;
              return (
                <li
                  key={unit.id}
                  className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3"
                >
                  {isEditing ? (
                    <form
                      className="flex min-w-0 flex-col gap-3"
                      noValidate
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitEdit(unit);
                      }}
                    >
                      {editError !== null ? (
                        <AuthAlert variant="error">{editError}</AuthAlert>
                      ) : null}
                      {editConflict ? (
                        <AuthAlert variant="warning" title="Данные уже изменены">
                          <p>
                            Введённые значения сохранены. Обновите единицу и повторите сохранение.
                          </p>
                          <div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void refreshEdit(unit.id)}
                            >
                              <RefreshCw className="size-4" aria-hidden="true" />
                              Обновить данные
                            </Button>
                          </div>
                        </AuthAlert>
                      ) : null}
                      <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                        <div className="flex flex-wrap gap-1">
                          <dt className="text-muted-foreground">Код:</dt>
                          <dd className="font-medium">{unit.code}</dd>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <dt className="text-muted-foreground">Дробность:</dt>
                          <dd className="font-medium">{unit.fractional ? 'дробная' : 'целая'}</dd>
                        </div>
                      </dl>
                      <p className="text-xs text-muted-foreground">
                        Код и дробность у существующей единицы изменить нельзя.
                      </p>
                      <FormField
                        id={`unit-edit-name-${unit.id}`}
                        label="Название"
                        error={editFieldError}
                      >
                        <input
                          id={`unit-edit-name-${unit.id}`}
                          type="text"
                          className={controlClassName}
                          maxLength={100}
                          value={editName}
                          aria-invalid={editFieldError !== undefined ? true : undefined}
                          onChange={(event) => {
                            setEditName(event.target.value);
                            setEditFieldError(undefined);
                            setEditError(null);
                          }}
                        />
                      </FormField>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={editActive}
                          onChange={(event) => {
                            setEditActive(event.target.checked);
                            setEditError(null);
                          }}
                        />
                        Единица активна
                      </label>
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
                            setEditError(null);
                            setEditFieldError(undefined);
                            setEditConflict(false);
                          }}
                        >
                          Отмена
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="break-words text-sm font-medium">{unit.name}</span>
                        <Badge variant="secondary">{unit.code}</Badge>
                        <Badge variant="secondary">{unit.fractional ? 'Дробная' : 'Целая'}</Badge>
                        <StatusBadge
                          status={unit.active ? 'ACTIVE' : 'INACTIVE'}
                          label={unit.active ? 'Активна' : 'Неактивна'}
                        />
                        <span className="text-xs text-muted-foreground">версия {unit.version}</span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          startEdit(unit);
                        }}
                      >
                        Редактировать
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function AdminCatalogPage() {
  const auth = useAuth();
  if (auth.user === null) {
    return null;
  }
  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Tags className="size-6 text-muted-foreground" aria-hidden="true" />
          <h1 className="text-2xl font-semibold tracking-tight">Справочники каталога</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Категории и единицы измерения. Неактивные записи скрываются из новых заявок.
        </p>
      </header>
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <CategoriesSection />
        <UnitsSection />
      </div>
    </main>
  );
}
