import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import type { Order } from '@/features/orders/api/orderApi';
import {
  useOrderParcelsQuery,
  usePackOrder,
  useReadyOrder,
} from '@/features/deliveries/api/deliveryQueries';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { ParcelCard } from './ParcelCard';

type ParcelDraft = Record<string, string>;

function parseMilli(raw: string): number | null {
  const value = raw.trim();
  if (value === '') return 0;
  if (!/^\d{1,9}(\.\d{0,3})?$/.test(value)) return null;
  const [whole = '0', frac = ''] = value.split('.');
  return Number(whole) * 1000 + Number(frac.padEnd(3, '0'));
}

function formatMilli(milli: number): string {
  const whole = Math.floor(milli / 1000);
  const frac = String(milli % 1000).padStart(3, '0');
  return `${whole}.${frac}`;
}

function initialDrafts(order: Order): ParcelDraft[] {
  const first: ParcelDraft = {};
  for (const line of order.lines) {
    first[line.id] = line.quantity;
  }
  return [first];
}

export function SupplierPackingPanel({ order }: { order: Order }) {
  const pack = usePackOrder(order.id);
  const ready = useReadyOrder(order.id);
  const showParcels = order.status !== 'PAID' && order.status !== 'PACKING';
  const parcelsQuery = useOrderParcelsQuery(order.id, showParcels);
  const [drafts, setDrafts] = useState<ParcelDraft[]>(() => initialDrafts(order));
  const [validationError, setValidationError] = useState<string | null>(null);

  if (order.status === 'PAID') {
    return (
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Сборка заказа</CardTitle>
          <CardDescription>
            Заказ оплачен. Начните сборку, затем разделите позиции на посылки.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div>
            <Button
              type="button"
              onClick={() => {
                setValidationError(null);
                pack.mutate(
                  { version: order.version },
                  {
                    onError: (error) => {
                      setValidationError(errorToMessage(error));
                    },
                  },
                );
              }}
              disabled={pack.isPending}
            >
              {pack.isPending ? 'Начинаем сборку…' : 'Начать сборку'}
            </Button>
          </div>
          {validationError !== null ? <p role="alert">{validationError}</p> : null}
          {pack.isError && validationError === null ? (
            <p role="alert">{errorToMessage(pack.error)}</p>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  if (order.status === 'PACKING') {
    const perLine = order.lines.map((line) => {
      const ordered = parseMilli(line.quantity) ?? 0;
      let allocated = 0;
      let invalid = false;
      for (const draft of drafts) {
        const parsed = parseMilli(draft[line.id] ?? '');
        if (parsed === null) {
          invalid = true;
        } else {
          allocated += parsed;
        }
      }
      return { line, ordered, allocated, invalid };
    });
    const parcelsHaveContent = drafts.every((draft) =>
      order.lines.some((line) => (parseMilli(draft[line.id] ?? '') ?? 0) > 0),
    );
    const canSubmit =
      drafts.length > 0 &&
      parcelsHaveContent &&
      perLine.every((item) => !item.invalid && item.allocated === item.ordered) &&
      !ready.isPending;

    return (
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Сборка заказа</CardTitle>
          <CardDescription>
            Распределите количество каждой позиции по непустым посылкам. Сумма по посылкам должна
            точно совпадать с заказом.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-muted/40 p-3 text-sm">
            {perLine.map(({ line, ordered, allocated, invalid }) => (
              <div
                key={line.id}
                className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1"
              >
                <span className="min-w-0 break-words font-medium">{line.name}</span>
                <span
                  className={
                    invalid || allocated !== ordered ? 'text-destructive' : 'text-muted-foreground'
                  }
                >
                  Распределено {invalid ? '—' : formatMilli(allocated)} из {formatMilli(ordered)}{' '}
                  {line.unitCode}
                </span>
              </div>
            ))}
          </div>

          {drafts.map((draft, parcelIndex) => (
            <div
              key={parcelIndex}
              className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Посылка {parcelIndex + 1}</h3>
                {drafts.length > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDrafts((current) => current.filter((_, index) => index !== parcelIndex));
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Удалить
                  </Button>
                ) : null}
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                {order.lines.map((line) => (
                  <FormField
                    key={line.id}
                    id={`parcel-${parcelIndex}-line-${line.id}`}
                    label={`${line.name} (${line.unitCode})`}
                  >
                    <input
                      id={`parcel-${parcelIndex}-line-${line.id}`}
                      type="text"
                      inputMode="decimal"
                      className={controlClassName}
                      placeholder="0"
                      value={draft[line.id] ?? ''}
                      onChange={(event) => {
                        const value = event.target.value;
                        setValidationError(null);
                        setDrafts((current) =>
                          current.map((item, index) =>
                            index === parcelIndex ? { ...item, [line.id]: value } : item,
                          ),
                        );
                      }}
                    />
                  </FormField>
                ))}
              </div>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDrafts((current) => [...current, {}]);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Добавить посылку
            </Button>
          </div>

          {validationError !== null ? <p role="alert">{validationError}</p> : null}
          {ready.isError && validationError === null ? (
            <p role="alert">{errorToMessage(ready.error)}</p>
          ) : null}

          <div>
            <Button
              type="button"
              disabled={!canSubmit}
              onClick={() => {
                setValidationError(null);
                const parcels = drafts.map((draft) => ({
                  lines: order.lines
                    .map((line) => ({
                      orderLineId: line.id,
                      quantity: parseMilli(draft[line.id] ?? '') ?? 0,
                    }))
                    .filter((line) => line.quantity > 0)
                    .map((line) => ({
                      orderLineId: line.orderLineId,
                      quantity: formatMilli(line.quantity),
                    })),
                }));
                ready.mutate({ version: order.version, parcels });
              }}
            >
              {ready.isPending ? 'Отправляем готовность…' : 'Отметить готовность'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Посылки</CardTitle>
        <CardDescription>Разбивка заказа на посылки.</CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        {parcelsQuery.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем посылки…
          </p>
        ) : null}
        {parcelsQuery.isError ? (
          <div className="flex flex-col gap-2 text-sm">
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
        {parcelsQuery.isSuccess && parcelsQuery.data.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Посылок пока нет.</p>
        ) : null}
        {parcelsQuery.isSuccess && parcelsQuery.data.data.length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {parcelsQuery.data.data.map((parcel) => (
              <ParcelCard key={parcel.id} parcel={parcel} />
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
