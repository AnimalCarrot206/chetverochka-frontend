import { ArrowLeft, RefreshCw, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import {
  useComparisonQuery,
  useEstimateQuery,
  useSubmitReview,
} from '@/features/offers/api/offerQueries';
import type { ComparisonItem, ComparisonOffer } from '@/features/offers/api/offerApi';
import { useRequestQuery } from '@/features/requests/api/requestQueries';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const SELECTABLE_STATUSES = new Set(['COLLECTING', 'REWORK']);

interface SupplierColumn {
  supplierId: string;
  name: string;
  delivery: string;
  supplyAt: string | null;
  terms: string | null;
}

function collectSuppliers(items: readonly ComparisonItem[]): SupplierColumn[] {
  const map = new Map<string, SupplierColumn>();
  for (const item of items) {
    for (const offer of item.offers) {
      if (!map.has(offer.supplierId)) {
        map.set(offer.supplierId, {
          supplierId: offer.supplierId,
          name: offer.name,
          delivery: offer.delivery,
          supplyAt: offer.supplyAt,
          terms: offer.terms,
        });
      }
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

function findOffer(item: ComparisonItem, supplierId: string): ComparisonOffer | undefined {
  return item.offers.find((offer) => offer.supplierId === supplierId);
}

export function RequestComparisonPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const requestId = params.id ?? '';

  const requestQuery = useRequestQuery(requestId);
  const comparisonQuery = useComparisonQuery(requestId);
  const submitMutation = useSubmitReview(requestId);

  const [selection, setSelection] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const items = useMemo(() => comparisonQuery.data?.data.items ?? [], [comparisonQuery.data]);
  const suppliers = useMemo(() => collectSuppliers(items), [items]);
  const offerIds = useMemo(
    () =>
      items
        .map((item) => {
          const offerId = selection[item.itemId];
          if (offerId === undefined) {
            return undefined;
          }
          return item.offers.some((offer) => offer.offerId === offerId) ? offerId : undefined;
        })
        .filter((offerId): offerId is string => offerId !== undefined),
    [items, selection],
  );
  const estimateQuery = useEstimateQuery(requestId, offerIds, comparisonQuery.isSuccess);
  const estimate = estimateQuery.data?.data;

  if (auth.user === null) {
    return null;
  }

  if (requestQuery.isPending || comparisonQuery.isPending) {
    return (
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to={`/requests/${requestId}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К заявке
        </Link>
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем сравнение предложений…
          </CardContent>
        </Card>
      </main>
    );
  }

  if (requestQuery.isError || comparisonQuery.isError) {
    const error = requestQuery.isError ? requestQuery.error : comparisonQuery.error;
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to={`/requests/${requestId}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К заявке
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>
              {notFound ? 'Заявка не найдена' : 'Не удалось загрузить сравнение'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">
              {notFound
                ? 'Заявка или сравнение недоступны вашей учётной записи.'
                : errorToMessage(error)}
            </p>
            {!notFound ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void requestQuery.refetch();
                    void comparisonQuery.refetch();
                  }}
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Повторить
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>
    );
  }

  const request = requestQuery.data.data;
  const comparison = comparisonQuery.data.data;
  const isPurchaser = auth.user.role === 'PURCHASER';
  const canSelect = isPurchaser && SELECTABLE_STATUSES.has(request.status);
  const allSelected = items.length > 0 && offerIds.length === items.length;
  const complete = estimate?.complete === true && allSelected;
  const canSubmit = canSelect && complete && !estimateQuery.isFetching && !submitMutation.isPending;

  const chooseOffer = (itemId: string, offerId: string): void => {
    if (!canSelect) {
      return;
    }
    setActionError(null);
    setSelection((current) => ({ ...current, [itemId]: offerId }));
  };

  const resetItem = (itemId: string): void => {
    if (!canSelect) {
      return;
    }
    setSelection((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => key !== itemId)),
    );
  };

  const submit = (): void => {
    setActionError(null);
    if (!allSelected) {
      setActionError('Выберите предложение для каждой позиции');
      return;
    }
    submitMutation.mutate(
      { version: request.version, offerIds },
      {
        onSuccess: () => {
          void navigate(`/requests/${requestId}/review`);
        },
        onError: (error: unknown) => {
          if (error instanceof ApiError && error.code === 'INCOMPLETE_OFFERS') {
            setActionError('Выбраны не все позиции: выберите предложение для каждой строки');
          } else {
            setActionError(errorToMessage(error));
          }
          if (error instanceof ApiError && (error.status === 409 || error.status === 422)) {
            void requestQuery.refetch();
            void comparisonQuery.refetch();
          }
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={`/requests/${requestId}`}
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />К заявке
          </Link>
          <Link
            to={`/requests/${requestId}/review`}
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            История версий смет
          </Link>
        </div>
        <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="break-words text-2xl font-semibold tracking-tight">
              Сравнение предложений
            </h1>
            <p className="break-words text-sm text-muted-foreground">
              {request.number} · {request.title} · раунд {comparison.round}
            </p>
          </div>
          <Badge variant="secondary">{formatStatusLabel(request.status)}</Badge>
        </header>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Параметры заявки</CardTitle>
          <CardDescription>
            Победитель по каждой позиции выбирается вручную. Доставка каждого поставщика учитывается
            один раз на всю смету.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Срок поставки</dt>
              <dd>{formatDateTime(request.deadline)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Лимит заявки</dt>
              <dd>{formatMoney(request.budgetLimit)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Версия заявки</dt>
              <dd>{comparison.version}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Матрица сравнения</CardTitle>
          <CardDescription>
            Минимальная цена по каждой позиции подсвечена. Таблица прокручивается по горизонтали
            внутри блока.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-3">
          {!canSelect ? (
            <AuthAlert variant="info">
              {isPurchaser
                ? 'Выбор предложений доступен в статусах «Сбор предложений» и «На доработке».'
                : 'Сравнение доступно только для просмотра.'}
            </AuthAlert>
          ) : null}
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">В заявке нет позиций для сравнения.</p>
          ) : suppliers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Пока нет ответов поставщиков в текущем раунде.
            </p>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-lg border border-border">
              <table className="w-max min-w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-left align-top">
                    <th className="sticky left-0 z-10 min-w-[180px] max-w-[260px] bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
                      Позиция
                    </th>
                    {suppliers.map((supplier) => (
                      <th key={supplier.supplierId} className="min-w-[190px] px-3 py-2">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium">{supplier.name}</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            Доставка: {formatMoney(supplier.delivery)}
                          </span>
                          <span className="text-xs font-normal text-muted-foreground">
                            Готовность:{' '}
                            {supplier.supplyAt !== null ? formatDateTime(supplier.supplyAt) : '—'}
                          </span>
                          {supplier.terms !== null && supplier.terms.trim() !== '' ? (
                            <span className="text-xs font-normal text-muted-foreground">
                              Условия: {supplier.terms}
                            </span>
                          ) : null}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const selectedOfferId = selection[item.itemId];
                    const hasValidSelection = item.offers.some(
                      (offer) => offer.offerId === selectedOfferId,
                    );
                    return (
                      <tr key={item.itemId} className="border-b border-border/60 align-top">
                        <th
                          scope="row"
                          className="sticky left-0 z-10 min-w-[180px] max-w-[260px] bg-card px-3 py-3 text-left font-normal"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="font-medium">{item.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {item.quantity} {item.unitCode}
                            </span>
                            {item.details !== null && item.details.trim() !== '' ? (
                              <span className="text-xs text-muted-foreground">{item.details}</span>
                            ) : null}
                            {item.minPrice !== null ? (
                              <span className="text-xs text-muted-foreground">
                                Минимум: {formatMoney(item.minPrice)}
                              </span>
                            ) : null}
                            {hasValidSelection ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="w-fit px-1"
                                disabled={!canSelect}
                                onClick={() => {
                                  resetItem(item.itemId);
                                }}
                              >
                                Сбросить выбор
                              </Button>
                            ) : null}
                          </div>
                        </th>
                        {suppliers.map((supplier) => {
                          const offer = findOffer(item, supplier.supplierId);
                          if (offer === undefined) {
                            return (
                              <td
                                key={supplier.supplierId}
                                className="border-l border-border/60 px-3 py-3 text-center text-muted-foreground"
                              >
                                —
                              </td>
                            );
                          }
                          const selected = selectedOfferId === offer.offerId;
                          const disabled = !canSelect || submitMutation.isPending;
                          return (
                            <td
                              key={supplier.supplierId}
                              className={cn(
                                'border-l border-border/60 p-2 align-top',
                                offer.isMin && 'bg-emerald-500/5',
                              )}
                            >
                              <label
                                className={cn(
                                  'flex min-w-[170px] cursor-pointer flex-col gap-1 rounded-md border p-2 transition-colors',
                                  selected
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border/70 hover:bg-muted/40',
                                  offer.isMin && !selected && 'border-emerald-500/50',
                                  disabled && 'cursor-default',
                                )}
                              >
                                <span className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="radio"
                                    name={`item-${item.itemId}`}
                                    checked={selected}
                                    disabled={disabled}
                                    aria-label={`${item.name}: выбрать ${supplier.name} за ${offer.price}`}
                                    onChange={() => {
                                      chooseOffer(item.itemId, offer.offerId);
                                    }}
                                  />
                                  <span className="font-medium">{formatMoney(offer.price)}</span>
                                  {offer.isMin ? (
                                    <Badge variant="secondary">Лучшая цена</Badge>
                                  ) : null}
                                </span>
                                <span className="text-xs text-muted-foreground">за единицу</span>
                                <span className="text-xs">
                                  Сумма строки: {formatMoney(offer.subtotal)}
                                </span>
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Расчёт сметы</CardTitle>
          <CardDescription>
            Пересчитывается автоматически при изменении выбора. Цены и итог считает сервер.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-4">
          {estimateQuery.isError ? (
            <AuthAlert variant="error">{errorToMessage(estimateQuery.error)}</AuthAlert>
          ) : null}
          {estimateQuery.isPending ? (
            <p className="text-sm text-muted-foreground">Рассчитываем смету…</p>
          ) : null}
          {estimate !== undefined ? (
            <>
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Итого смета</dt>
                  <dd className="text-lg font-semibold" data-testid="estimate-total">
                    {formatMoney(estimate.total)}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Лимит заявки</dt>
                  <dd>{formatMoney(estimate.requestLimit)}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Остаток лимита заявки</dt>
                  <dd>{formatMoney(estimate.requestRemaining)}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Остаток бюджета мероприятия</dt>
                  <dd>{formatMoney(estimate.remaining)}</dd>
                </div>
              </dl>

              {estimate.requestExceeded ? (
                <AuthAlert variant="warning" title="Превышен лимит заявки">
                  Смета {formatMoney(estimate.total)} превышает лимит заявки{' '}
                  {formatMoney(estimate.requestLimit)}. Остаток лимита заявки:{' '}
                  {formatMoney(estimate.requestRemaining)}.
                </AuthAlert>
              ) : null}
              {estimate.eventExceeded ? (
                <AuthAlert variant="warning" title="Превышен бюджет мероприятия">
                  Требуется {formatMoney(estimate.eventRequired)} при бюджете мероприятия{' '}
                  {formatMoney(estimate.eventLimit)} (обязательства других заявок:{' '}
                  {formatMoney(estimate.eventCommitted)}). Остаток бюджета:{' '}
                  {formatMoney(estimate.remaining)}.
                </AuthAlert>
              ) : null}
              {!complete ? (
                <p className="text-sm text-muted-foreground" data-testid="estimate-incomplete">
                  {estimate.missingItemIds.length > 0
                    ? `Не выбраны предложения для позиций: ${estimate.missingItemIds.length}.`
                    : 'Выберите предложение для каждой позиции.'}
                </p>
              ) : null}

              {estimate.snapshot.groups.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold">Группы по поставщикам</h3>
                  <ul className="flex flex-col gap-2">
                    {estimate.snapshot.groups.map((group) => (
                      <li
                        key={group.supplierId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="font-medium">{group.supplierName}</span>
                          <span className="text-xs text-muted-foreground">
                            Позиций: {group.lines.length} · доставка {formatMoney(group.delivery)}
                          </span>
                        </div>
                        <span className="font-medium">{formatMoney(group.total)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}

          {actionError !== null ? <AuthAlert variant="error">{actionError}</AuthAlert> : null}
          {canSelect ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={!canSubmit}
                onClick={() => {
                  submit();
                }}
              >
                <Send className="size-4" aria-hidden="true" />
                {submitMutation.isPending ? 'Отправляем…' : 'Отправить на согласование'}
              </Button>
              {!allSelected ? (
                <span className="text-xs text-muted-foreground">
                  Выберите предложение для всех позиций, чтобы отправить смету.
                </span>
              ) : null}
            </div>
          ) : null}
          {!canSelect && estimate?.complete === true && isPurchaser ? (
            <div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void navigate(`/requests/${requestId}/review`);
                }}
              >
                Перейти к истории версий смет
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
