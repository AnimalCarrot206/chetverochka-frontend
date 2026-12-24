import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { DocumentsPanel } from '@/features/documents/ui/DocumentsPanel';
import { useOrderQuery } from '@/features/orders/api/orderQueries';
import { useRequestCommand, useRequestQuery } from '@/features/requests/api/requestQueries';
import { OrderParcelsPanel } from '@/features/deliveries/ui/OrderParcelsPanel';
import { SupplierPackingPanel } from '@/features/deliveries/ui/SupplierPackingPanel';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { ORDER_STATUS_LABELS, formatStatusLabel } from '@/shared/lib/labels';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function OrderDetailsPage() {
  const { id = '' } = useParams();
  const auth = useAuth();
  const query = useOrderQuery(id);
  const isOrganizerRole = auth.user?.role === 'ORGANIZER';
  const isPurchaser = auth.user?.role === 'PURCHASER';
  const canOpenRequest = isOrganizerRole || isPurchaser;
  const requestId = query.data?.data.requestId;
  const requestQuery = useRequestQuery(canOpenRequest ? requestId : undefined);
  const requestCommand = useRequestCommand(requestId ?? '');
  const [actionError, setActionError] = useState<string | null>(null);

  if (auth.user === null) {
    return null;
  }

  const order = query.data?.data;
  const isOrganizer = auth.user.role === 'ORGANIZER';
  const isSupplier = auth.user.role === 'SUPPLIER';
  const showParcels =
    order !== undefined &&
    (order.status === 'READY' ||
      order.status === 'IN_DELIVERY' ||
      order.status === 'DELIVERED' ||
      order.status === 'ACCEPTED');
  const completedRequest = requestQuery.data?.data;
  const hasPricing = order?.total !== undefined;
  const paymentLabel =
    order?.status === 'AWAITING_PAYMENT'
      ? 'Ожидает оплаты'
      : order !== undefined && (order.status === 'PAID' || (order.paidAt ?? null) !== null)
        ? 'Оплачено'
        : order !== undefined
          ? formatStatusLabel(order.status)
          : '';

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <div>
          <Link
            to="/orders"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            К списку заказов
          </Link>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {order !== undefined ? `Заказ ${order.id.slice(0, 8)}` : 'Карточка заказа'}
        </h1>
      </header>

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем заказ…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заказ</CardTitle>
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

      {order !== undefined ? (
        <>
          <Card className="min-w-0">
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-1">
                <CardTitle className="break-all">{order.id}</CardTitle>
                <CardDescription>
                  Создан {formatDateTime(order.createdAt)} · версия {order.version}
                </CardDescription>
              </div>
              <StatusBadge status={order.status} />
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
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
                  <dt className="text-xs text-muted-foreground">Адрес забора</dt>
                  <dd className="break-words">{order.pickup}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">Адрес доставки</dt>
                  <dd className="break-words">{order.destination}</dd>
                </div>
                {order.delivery !== undefined ? (
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <dt className="text-xs text-muted-foreground">Доставка</dt>
                    <dd>{formatMoney(order.delivery)}</dd>
                  </div>
                ) : null}
              </dl>
              {isOrganizer && completedRequest?.status === 'COMPLETED' ? (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Заявка завершена.</span>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={requestCommand.isPending}
                      onClick={() => {
                        setActionError(null);
                        requestCommand.mutate(
                          { type: 'archive', version: completedRequest.version },
                          {
                            onError: (error: unknown) => {
                              setActionError(errorToMessage(error));
                              void requestQuery.refetch();
                            },
                          },
                        );
                      }}
                    >
                      Архивировать заявку
                    </Button>
                  </div>
                  {actionError !== null ? <p role="alert">{actionError}</p> : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Оплата</CardTitle>
              <CardDescription>
                Учебная оплата не списывает деньги и подтверждается только сервером.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Статус оплаты</span>
                <StatusBadge
                  status={
                    paymentLabel === 'Ожидает оплаты'
                      ? 'AWAITING_PAYMENT'
                      : paymentLabel === 'Оплачено'
                        ? 'PAID'
                        : order.status
                  }
                  label={paymentLabel}
                  data-testid="payment-status"
                />
                {order.paidAt !== undefined && order.paidAt !== null ? (
                  <span className="text-xs text-muted-foreground">
                    Оплачено {formatDateTime(order.paidAt)}
                  </span>
                ) : null}
                {order.paidAt === undefined && order.status === 'PAID' ? (
                  <span className="text-xs text-muted-foreground">Оплачено</span>
                ) : null}
              </div>
              {isOrganizer && order.status === 'AWAITING_PAYMENT' ? (
                <Button asChild>
                  <Link to={`/orders/${order.id}/pay`}>Оплатить</Link>
                </Button>
              ) : null}
              {order.status === 'PAID' ? (
                <StatusBadge status="PAID" label={ORDER_STATUS_LABELS.PAID} />
              ) : null}
            </CardContent>
          </Card>

          {isSupplier ? <SupplierPackingPanel order={order} /> : null}

          <DocumentsPanel
            requestId={order.requestId}
            orderId={order.id}
            requestStatus={completedRequest?.status}
          />

          {showParcels && (isOrganizer || isPurchaser) ? (
            <OrderParcelsPanel
              orderId={order.id}
              canAccept={isOrganizer}
              canResolve={isPurchaser}
            />
          ) : null}

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Состав заказа</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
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
                    {order.lines.length === 0 ? (
                      <tr>
                        <td colSpan={hasPricing ? 4 : 2} className="py-3 text-muted-foreground">
                          Строк заказа нет.
                        </td>
                      </tr>
                    ) : (
                      order.lines.map((line) => (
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
                      ))
                    )}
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
        </>
      ) : null}
    </main>
  );
}
