import { RefreshCw, Route } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import {
  useDeliverParcel,
  useOrderParcelsQuery,
  useReleaseOrder,
} from '@/features/deliveries/api/deliveryQueries';
import { ParcelCard } from '@/features/deliveries/ui/ParcelCard';
import type { Order } from '@/features/orders/api/orderApi';
import { useOrdersQuery } from '@/features/orders/api/orderQueries';
import { formatDateTime } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

function DeliveryOrderCard({ order }: { order: Order }) {
  const parcelsQuery = useOrderParcelsQuery(order.id);
  const release = useReleaseOrder();
  const deliver = useDeliverParcel();
  const [error, setError] = useState<string | null>(null);
  const parcels = parcelsQuery.data?.data ?? [];
  const canRelease =
    order.status === 'READY' &&
    parcelsQuery.isSuccess &&
    parcels.length > 0 &&
    parcels.every((parcel) => parcel.status === 'PREPARED');

  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <CardTitle className="break-all text-base">Заказ {order.id.slice(0, 8)}</CardTitle>
          <CardDescription>Создан {formatDateTime(order.createdAt)}</CardDescription>
        </div>
        <Badge variant={order.status === 'IN_DELIVERY' ? 'default' : 'secondary'}>
          {formatStatusLabel(order.status)}
        </Badge>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4 text-sm">
        <dl className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Адрес забора</dt>
            <dd className="break-words font-medium">{order.pickup}</dd>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Адрес доставки</dt>
            <dd className="break-words font-medium">{order.destination}</dd>
          </div>
        </dl>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-xs font-medium text-muted-foreground">Состав заказа</h3>
          <ul className="flex min-w-0 flex-col gap-1">
            {order.lines.map((line) => (
              <li key={line.id} className="flex min-w-0 flex-wrap justify-between gap-x-3">
                <span className="min-w-0 break-words">{line.name}</span>
                <span className="whitespace-nowrap text-muted-foreground">
                  {line.quantity} {line.unitCode}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">Посылки</h3>
          {parcelsQuery.isPending ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
              Загружаем посылки…
            </p>
          ) : null}
          {parcelsQuery.isError ? (
            <div className="flex flex-col gap-2">
              <p role="alert">{errorToMessage(parcelsQuery.error)}</p>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void parcelsQuery.refetch()}
                >
                  Повторить
                </Button>
              </div>
            </div>
          ) : null}
          {parcelsQuery.isSuccess && parcels.length === 0 ? (
            <p className="text-muted-foreground">Посылки ещё не сформированы.</p>
          ) : null}
          {parcels.length > 0 ? (
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              {parcels.map((parcel) => (
                <ParcelCard
                  key={parcel.id}
                  parcel={parcel}
                  actions={
                    parcel.status === 'PICKED_UP' ? (
                      <Button
                        type="button"
                        size="lg"
                        className="w-full sm:w-auto"
                        disabled={deliver.isPending}
                        onClick={() => {
                          setError(null);
                          deliver.mutate(
                            { parcelId: parcel.id, version: parcel.version, orderId: order.id },
                            {
                              onError: (mutationError) => {
                                setError(errorToMessage(mutationError));
                                void parcelsQuery.refetch();
                              },
                            },
                          );
                        }}
                      >
                        {deliver.isPending && deliver.variables.parcelId === parcel.id
                          ? 'Отмечаем…'
                          : 'Доставлено'}
                      </Button>
                    ) : undefined
                  }
                />
              ))}
            </div>
          ) : null}
        </div>

        {error !== null ? <p role="alert">{error}</p> : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
            <Link to={`/orders/${order.id}`}>Карточка заказа</Link>
          </Button>
          {canRelease ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
              disabled={release.isPending}
              onClick={() => {
                setError(null);
                release.mutate(
                  { orderId: order.id, version: order.version },
                  {
                    onError: (mutationError) => {
                      setError(errorToMessage(mutationError));
                    },
                  },
                );
              }}
            >
              {release.isPending ? 'Возвращаем…' : 'Вернуть в очередь'}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function DeliveriesPage() {
  const query = useOrdersQuery({ pageSize: 100 });
  const orders = query.data?.data ?? [];

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Доставки</h1>
          <p className="text-sm text-muted-foreground">
            Назначенные вам заказы и посылки. Цены и коммерческие условия скрыты.
          </p>
        </div>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link to="/deliveries/route">
            <Route className="size-4" aria-hidden="true" />
            Маршрутный лист
          </Link>
        </Button>
      </header>

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем назначенные заказы…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить доставки</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">{errorToMessage(query.error)}</p>
            <div>
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {query.isSuccess && orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-5 text-sm text-muted-foreground">
            <p>Назначенных заказов пока нет.</p>
            <div>
              <Button asChild variant="outline">
                <Link to="/orders/free">Очередь свободных заказов</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {orders.map((order) => (
        <DeliveryOrderCard key={order.id} order={order} />
      ))}
    </main>
  );
}
