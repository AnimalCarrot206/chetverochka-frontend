import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useClaimOrder, useFreeOrdersQuery } from '@/features/deliveries/api/deliveryQueries';
import { formatDateTime } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function FreeOrdersPage() {
  const navigate = useNavigate();
  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const query = useFreeOrdersQuery(appliedQuery);
  const claim = useClaimOrder();
  const [error, setError] = useState<string | null>(null);

  const orders = query.data?.data ?? [];

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Свободные заказы</h1>
        <p className="text-sm text-muted-foreground">
          Готовые к доставке заказы без назначенного курьера. Цены и коммерческие условия скрыты.
        </p>
      </header>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Поиск</CardTitle>
          <CardDescription>По адресу забора, доставки или названию поставщика.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              setError(null);
              setAppliedQuery(queryInput.trim());
            }}
          >
            <FormField id="free-orders-q" label="Поиск по заказам" className="flex-1">
              <input
                id="free-orders-q"
                type="search"
                className={controlClassName}
                placeholder="Например, склад или адрес"
                value={queryInput}
                onChange={(event) => {
                  setQueryInput(event.target.value);
                }}
              />
            </FormField>
            <div className="flex gap-2">
              <Button type="submit" size="lg" className="flex-1 sm:flex-none">
                Найти
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="flex-1 sm:flex-none"
                onClick={() => {
                  setQueryInput('');
                  setAppliedQuery('');
                  setError(null);
                }}
              >
                Сбросить
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error !== null ? (
        <Card className="min-w-0">
          <CardContent className="flex flex-col gap-3 pt-5 text-sm">
            <p role="alert">{error}</p>
            <div>
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Обновить очередь
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем свободные заказы…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить очередь</CardTitle>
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
          <CardContent className="pt-5 text-sm text-muted-foreground">
            Свободных заказов сейчас нет.
          </CardContent>
        </Card>
      ) : null}

      {orders.map((order) => (
        <Card key={order.id} className="min-w-0">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="break-all text-base">Заказ {order.id.slice(0, 8)}</CardTitle>
              <CardDescription>Создан {formatDateTime(order.createdAt)}</CardDescription>
            </div>
            <Badge variant="secondary">{formatStatusLabel(order.status)}</Badge>
          </CardHeader>
          <CardContent className="flex min-w-0 flex-col gap-3 text-sm">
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
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                size="lg"
                className="w-full sm:w-auto"
                disabled={claim.isPending && claim.variables.orderId === order.id}
                onClick={() => {
                  setError(null);
                  claim.mutate(
                    { orderId: order.id, version: order.version },
                    {
                      onSuccess: () => {
                        void navigate('/deliveries');
                      },
                      onError: (mutationError) => {
                        setError(errorToMessage(mutationError));
                        void query.refetch();
                      },
                    },
                  );
                }}
              >
                {claim.isPending && claim.variables.orderId === order.id
                  ? 'Назначаем…'
                  : 'Взять заказ'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </main>
  );
}
