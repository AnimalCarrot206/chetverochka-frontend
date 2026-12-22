import { ExternalLink, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import {
  useDeliverParcel,
  useDeliveryRouteQuery,
  useOrderParcelsQuery,
  usePickupParcel,
} from '@/features/deliveries/api/deliveryQueries';
import type { DeliveryStop } from '@/features/deliveries/api/deliveryApi';
import { formatDateTime } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

function mapUrl(address: string): string {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;
}

function RouteStopCard({
  stop,
  index,
  onRefresh,
}: {
  stop: DeliveryStop;
  index: number;
  onRefresh: () => void;
}) {
  const parcelsQuery = useOrderParcelsQuery(stop.orderId);
  const pickup = usePickupParcel();
  const deliver = useDeliverParcel();
  const [error, setError] = useState<string | null>(null);
  const isPickup = stop.kind === 'PICKUP';
  const parcels = (parcelsQuery.data?.data ?? []).filter((parcel) =>
    stop.parcelIds.includes(parcel.id),
  );
  const pickupParcels = parcels.filter((parcel) => parcel.status === 'PREPARED');

  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <CardTitle className="text-base">
            {index + 1}. {isPickup ? 'Забор' : 'Доставка'}
          </CardTitle>
          <CardDescription>Срок {formatDateTime(stop.deadline)}</CardDescription>
        </div>
        <Badge variant={isPickup ? 'default' : 'secondary'}>
          {isPickup ? 'Забор' : 'Доставка'}
        </Badge>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4 text-sm">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Адрес</p>
          <p className="break-words text-base font-medium">{stop.address}</p>
        </div>

        <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
          <a href={mapUrl(stop.address)} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" aria-hidden="true" />
            Открыть на карте
          </a>
        </Button>

        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs text-muted-foreground">
            {isPickup ? 'Посылки к забору' : 'Посылки к доставке'} ({stop.parcelIds.length})
          </p>
          {parcelsQuery.isPending ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
              Загружаем посылки…
            </p>
          ) : null}
          {parcelsQuery.isError ? <p role="alert">{errorToMessage(parcelsQuery.error)}</p> : null}
          {isPickup && parcelsQuery.isSuccess && pickupParcels.length === 0 ? (
            <p className="text-muted-foreground">Все посылки на этой точке уже забраны.</p>
          ) : null}
          {isPickup
            ? pickupParcels.map((parcel) => (
                <div
                  key={parcel.id}
                  className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3"
                >
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">Посылка №{parcel.number}</span>
                    <Badge variant="secondary">{formatStatusLabel(parcel.status)}</Badge>
                  </div>
                  <ul className="flex min-w-0 flex-col gap-1">
                    {parcel.lines.map((line) => (
                      <li
                        key={line.orderLineId}
                        className="flex min-w-0 flex-wrap justify-between gap-x-3"
                      >
                        <span className="min-w-0 break-words">{line.name}</span>
                        <span className="whitespace-nowrap text-muted-foreground">
                          {line.quantity} {line.unitCode}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    type="button"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={pickup.isPending}
                    onClick={() => {
                      setError(null);
                      pickup.mutate(
                        { parcelId: parcel.id, version: parcel.version, orderId: stop.orderId },
                        {
                          onError: (mutationError) => {
                            setError(errorToMessage(mutationError));
                            void parcelsQuery.refetch();
                            onRefresh();
                          },
                        },
                      );
                    }}
                  >
                    {pickup.isPending && pickup.variables.parcelId === parcel.id
                      ? 'Отмечаем…'
                      : 'Отметить забор'}
                  </Button>
                </div>
              ))
            : parcels.map((parcel) => (
                <div
                  key={parcel.id}
                  className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3"
                >
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">Посылка №{parcel.number}</span>
                    <Badge variant="secondary">{formatStatusLabel(parcel.status)}</Badge>
                  </div>
                  {parcel.status === 'PICKED_UP' ? (
                    <Button
                      type="button"
                      size="lg"
                      className="w-full sm:w-auto"
                      disabled={deliver.isPending}
                      onClick={() => {
                        setError(null);
                        deliver.mutate(
                          { parcelId: parcel.id, version: parcel.version, orderId: stop.orderId },
                          {
                            onError: (mutationError) => {
                              setError(errorToMessage(mutationError));
                              void parcelsQuery.refetch();
                              onRefresh();
                            },
                          },
                        );
                      }}
                    >
                      {deliver.isPending && deliver.variables.parcelId === parcel.id
                        ? 'Отмечаем…'
                        : 'Доставлено'}
                    </Button>
                  ) : null}
                </div>
              ))}
        </div>

        {error !== null ? <p role="alert">{error}</p> : null}
      </CardContent>
    </Card>
  );
}

export function DeliveryRoutePage() {
  const query = useDeliveryRouteQuery();
  const stops = query.data?.data.stops ?? [];

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <div>
          <Link
            to="/deliveries"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            К назначенным доставкам
          </Link>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Маршрутный лист</h1>
        <p className="text-sm text-muted-foreground">
          Точки упорядочены по сроку и номеру заказа: сначала забор, затем доставка.
        </p>
      </header>

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем маршрут…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить маршрут</CardTitle>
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

      {query.isSuccess && stops.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-sm text-muted-foreground">
            Маршрут пуст: назначенных заказов с активными посылками нет.
          </CardContent>
        </Card>
      ) : null}

      {stops.map((stop, index) => (
        <RouteStopCard
          key={`${stop.orderId}-${stop.kind}`}
          stop={stop}
          index={index}
          onRefresh={() => void query.refetch()}
        />
      ))}
    </main>
  );
}
