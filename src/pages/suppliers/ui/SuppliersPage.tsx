import { RefreshCw, Truck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import {
  useSupplierMeQuery,
  useSuppliersQuery,
  useUpdateSupplierMe,
} from '@/features/suppliers/api/supplierQueries';
import { ApiError } from '@/shared/api/client';
import {
  EMPTY_ADDRESS,
  formatAddress,
  parseAddress,
  validateAddress,
  type AddressParts,
  type AddressValidationErrors,
} from '@/shared/lib/address';
import { AddressFields } from '@/shared/ui/AddressFields';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;

function SupplierListView() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useSuppliersQuery({
    q: appliedSearch === '' ? undefined : appliedSearch,
    page,
    pageSize: PAGE_SIZE,
  });
  const suppliers = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Поиск поставщиков</CardTitle>
          <CardDescription>Отображаются только активные поставщики.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <FormField
              id="suppliers-filter-q"
              label="Название поставщика"
              className="min-w-0 flex-1"
            >
              <input
                id="suppliers-filter-q"
                type="search"
                className={controlClassName}
                placeholder="Например, ООО «Поставщик»"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                }}
              />
            </FormField>
            <div className="flex gap-2">
              <Button type="submit">Найти</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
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

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем поставщиков…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить поставщиков</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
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
          </CardContent>
        </Card>
      ) : null}

      {query.isSuccess && suppliers.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <Truck className="size-6" aria-hidden="true" />
          <p>
            {appliedSearch !== ''
              ? 'Поставщики не найдены. Измените запрос.'
              : 'Активных поставщиков пока нет.'}
          </p>
        </div>
      ) : null}

      {suppliers.length > 0 && meta !== undefined ? (
        <>
          <p className="text-sm text-muted-foreground">Найдено: {meta.total}</p>
          <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {suppliers.map((supplier) => (
              <li key={supplier.id} className="min-w-0">
                <Card className="min-w-0">
                  <CardContent className="flex min-w-0 flex-col gap-2 p-4">
                    <span className="break-words text-sm font-semibold">{supplier.name}</span>
                    <div>
                      <StatusBadge status="ACTIVE" label="Активен" />
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          {meta.totalPages > 1 ? (
            <nav
              aria-label="Страницы поставщиков"
              className="flex items-center justify-between gap-2"
            >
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
    </>
  );
}

function SupplierProfileView() {
  const query = useSupplierMeQuery();
  const mutation = useUpdateSupplierMe();
  const supplier = query.data?.data;

  const [name, setName] = useState('');
  const [address, setAddress] = useState<AddressParts>({ ...EMPTY_ADDRESS });
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; pickupAddress?: string }>({});
  const [addressErrors, setAddressErrors] = useState<AddressValidationErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const initializedId = useRef<string | null>(null);
  useEffect(() => {
    if (supplier !== undefined && initializedId.current !== supplier.id) {
      initializedId.current = supplier.id;
      setName(supplier.name);
      setAddress(parseAddress(supplier.pickupAddress));
    }
  }, [supplier]);

  const submit = (): void => {
    if (supplier === undefined) {
      return;
    }
    setSuccess(null);
    setError(null);
    setConflict(false);
    const trimmedName = name.trim();
    const nextAddressErrors = validateAddress(address);
    const errors: { name?: string; pickupAddress?: string } = {};
    if (trimmedName === '') errors.name = 'Укажите название поставщика';
    else if (trimmedName.length > 255) errors.name = 'Название не должно превышать 255 символов';
    setAddressErrors(nextAddressErrors);
    if (Object.keys(errors).length > 0 || Object.keys(nextAddressErrors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    mutation.mutate(
      {
        version: supplier.version,
        name: trimmedName,
        pickupAddress: formatAddress(address),
      },
      {
        onSuccess: (response) => {
          setName(response.data.name);
          setAddress(parseAddress(response.data.pickupAddress));
          setAddressErrors({});
          setSuccess('Профиль поставщика обновлён.');
        },
        onError: (mutationError: unknown) => {
          if (
            mutationError instanceof ApiError &&
            mutationError.status === 409 &&
            mutationError.code === 'VERSION_CONFLICT'
          ) {
            setConflict(true);
            return;
          }
          if (mutationError instanceof ApiError && mutationError.status === 400) {
            const serverFields = getServerFieldErrors(mutationError);
            const mapped: { name?: string; pickupAddress?: string } = {};
            if (serverFields.name !== undefined) mapped.name = serverFields.name;
            if (serverFields.pickupAddress !== undefined) {
              mapped.pickupAddress = serverFields.pickupAddress;
            }
            if (Object.keys(mapped).length > 0) {
              setFieldErrors(mapped);
              return;
            }
          }
          setError(errorToMessage(mutationError));
        },
      },
    );
  };

  const refresh = async (): Promise<void> => {
    const result = await query.refetch();
    const fresh = result.data?.data;
    if (fresh !== undefined) {
      setName(fresh.name);
      setAddress(parseAddress(fresh.pickupAddress));
      setConflict(false);
      setError(null);
      setFieldErrors({});
      setAddressErrors({});
    }
  };

  if (query.isPending) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
          <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
          Загружаем профиль поставщика…
        </CardContent>
      </Card>
    );
  }

  if (query.isError || supplier === undefined) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Не удалось загрузить профиль поставщика</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p role="alert">{errorToMessage(query.error)}</p>
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Повторить
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Текущий профиль</CardTitle>
          <CardDescription>Название и адрес забора товаров.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <dl className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">Название</dt>
            <dd className="min-w-0 break-words">{supplier.name}</dd>
            <dt className="text-muted-foreground">Адрес забора</dt>
            <dd className="min-w-0 break-words">{supplier.pickupAddress}</dd>
            <dt className="text-muted-foreground">Версия</dt>
            <dd>{supplier.version}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Редактирование профиля</CardTitle>
          <CardDescription>
            Адрес забора блокируется после оформления первого заказа.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-4">
          {success !== null ? <AuthAlert variant="success">{success}</AuthAlert> : null}
          {error !== null ? <AuthAlert variant="error">{error}</AuthAlert> : null}
          {conflict ? (
            <AuthAlert variant="warning" title="Данные уже изменены">
              <p>
                Введённые значения сохранены в форме. Обновите актуальные данные и повторите
                сохранение.
              </p>
              <div>
                <Button type="button" variant="outline" size="sm" onClick={() => void refresh()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Обновить данные
                </Button>
              </div>
            </AuthAlert>
          ) : null}
          <form
            className="flex min-w-0 flex-col gap-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <FormField id="supplier-name" label="Название" error={fieldErrors.name}>
              <input
                id="supplier-name"
                type="text"
                className={controlClassName}
                maxLength={255}
                value={name}
                aria-invalid={fieldErrors.name !== undefined ? true : undefined}
                onChange={(event) => {
                  setName(event.target.value);
                  setFieldErrors({ ...fieldErrors, name: undefined });
                  setError(null);
                  setConflict(false);
                }}
              />
            </FormField>
            <AddressFields
              idPrefix="supplier-address"
              label="Адрес забора"
              value={address}
              errors={{
                ...addressErrors,
                address: addressErrors.address ?? fieldErrors.pickupAddress,
              }}
              onChange={(next) => {
                setAddress(next);
                setAddressErrors({});
                setFieldErrors({ ...fieldErrors, pickupAddress: undefined });
                setError(null);
                setConflict(false);
              }}
            />
            <div>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Сохраняем…' : 'Сохранить изменения'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

export function SuppliersPage() {
  const auth = useAuth();
  if (auth.user === null) {
    return null;
  }
  const isSupplier = auth.user.role === 'SUPPLIER';

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Поставщики</h1>
        <p className="text-sm text-muted-foreground">
          {isSupplier
            ? 'Ваш профиль поставщика и адрес забора.'
            : 'Активные поставщики для приглашения к участию в заявках.'}
        </p>
      </header>
      {isSupplier ? <SupplierProfileView /> : <SupplierListView />}
    </main>
  );
}
