import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { useOrdersQuery } from '@/features/orders/api/orderQueries';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { ORDER_STATUS_LABELS, formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;
const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS);

export function OrdersPage() {
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestId = searchParams.get('requestId') ?? '';
  const [requestIdInput, setRequestIdInput] = useState(requestId);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const query = useOrdersQuery({
    page,
    pageSize: PAGE_SIZE,
    ...(requestId === '' ? {} : { requestId }),
    ...(statusFilter === '' ? {} : { status: statusFilter }),
  });

  if (auth.user === null) {
    return null;
  }

  const canOpenRequest = auth.user.role === 'ORGANIZER' || auth.user.role === 'PURCHASER';
  const orders = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Заказы</h1>
        <p className="text-sm text-muted-foreground">
          Заказы, оформленные по утверждённым сметам. Повторное оформление не создаёт дублей.
        </p>
      </header>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>Фильтр по заявке и статусу заказа.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = requestIdInput.trim();
              if (trimmed === '') {
                setSearchParams({});
              } else {
                setSearchParams({ requestId: trimmed });
              }
              setPage(1);
            }}
          >
            <FormField id="orders-filter-request" label="Заявка">
              <input
                id="orders-filter-request"
                type="text"
                className={controlClassName}
                placeholder="Идентификатор заявки"
                value={requestIdInput}
                onChange={(event) => {
                  setRequestIdInput(event.target.value);
                }}
              />
            </FormField>
            <FormField id="orders-filter-status" label="Статус">
              <select
                id="orders-filter-status"
                className={controlClassName}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все статусы</option>
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {formatStatusLabel(status)}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="flex items-end gap-2">
              <Button type="submit">Найти</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRequestIdInput('');
                  setStatusFilter('');
                  setSearchParams({});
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
            Загружаем заказы…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заказы</CardTitle>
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

      {query.isSuccess && orders.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-sm text-muted-foreground">
            Заказов пока нет.
          </CardContent>
        </Card>
      ) : null}

      {orders.map((order) => {
        const hasPricing = order.total !== undefined || order.delivery !== undefined;
        return (
          <Card key={order.id} className="min-w-0">
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-1">
                <CardTitle>
                  <Link to={`/orders/${order.id}`} className="underline-offset-4 hover:underline">
                    Заказ {order.id.slice(0, 8)}
                  </Link>
                </CardTitle>
                <CardDescription>
                  Оформлен {formatDateTime(order.createdAt)} · версия {order.version}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={order.status === 'PAID' ? 'default' : 'secondary'}>
                  {formatStatusLabel(order.status)}
                </Badge>
                <Link
                  to={`/orders/${order.id}`}
                  className="text-sm text-primary underline-offset-4 hover:underline"
                >
                  Открыть заказ
                </Link>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Заявка</dt>
                  <dd className="break-all">
                    {canOpenRequest ? (
                      <Link
                        to={`/requests/${order.requestId}`}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        Открыть заявку
                      </Link>
                    ) : (
                      <span className="text-xs">{order.requestId}</span>
                    )}
                  </dd>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Поставщик</dt>
                  <dd className="break-all text-xs">{order.supplierId}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Склад забора</dt>
                  <dd className="break-words">{order.pickup}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Доставка</dt>
                  <dd className="break-words">
                    {order.destination}
                    {order.delivery !== undefined ? ` · ${formatMoney(order.delivery)}` : ''}
                  </dd>
                </div>
              </dl>
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full min-w-[320px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-1.5 pr-3 font-medium">Позиция</th>
                      <th className="py-1.5 pr-3 font-medium">Количество</th>
                      {hasPricing ? (
                        <>
                          <th className="py-1.5 pr-3 font-medium">Цена за ед.</th>
                          <th className="py-1.5 font-medium">Сумма</th>
                        </>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line) => (
                      <tr key={line.id} className="border-b border-border/60 align-top">
                        <td className="py-1.5 pr-3 font-medium">{line.name}</td>
                        <td className="py-1.5 pr-3">
                          {line.quantity} {line.unitCode}
                        </td>
                        {hasPricing ? (
                          <>
                            <td className="py-1.5 pr-3">
                              {line.price !== undefined ? formatMoney(line.price) : '—'}
                            </td>
                            <td className="py-1.5">
                              {line.subtotal !== undefined ? formatMoney(line.subtotal) : '—'}
                            </td>
                          </>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {order.total !== undefined ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                  <span className="font-medium">Итого по заказу</span>
                  <span className="font-semibold">{formatMoney(order.total)}</span>
                </div>
              ) : null}
            </CardContent>
          </Card>
        );
      })}

      {meta !== undefined && meta.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            Страница {meta.page} из {meta.totalPages} · всего заказов: {meta.total}
          </span>
          <div className="flex gap-2">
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
          </div>
        </div>
      ) : null}
    </main>
  );
}
