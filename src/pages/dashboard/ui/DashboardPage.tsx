import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw, ServerCrash } from 'lucide-react';
import { ApiError, getHealthLive } from '@/shared/api/client';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function DashboardPage() {
  const health = useQuery({
    queryKey: ['health', 'live'],
    queryFn: ({ signal }) => getHealthLive(signal),
    retry: false,
  });

  const errorMessage =
    health.error instanceof ApiError ? health.error.message : 'Не удалось связаться с сервером';

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Четверочка</h1>
          <p className="text-sm text-muted-foreground">
            Подготовка закупок для мероприятий: заявки, предложения поставщиков, сметы, заказы и
            доставка в одном месте.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Состояние сервиса</CardTitle>
            <CardDescription>Проверка доступности серверной части приложения.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {health.isPending ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
                Проверяем соединение…
              </div>
            ) : null}

            {health.isError ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2 text-sm">
                  <ServerCrash
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <span role="alert">{errorMessage}</span>
                    {health.error instanceof ApiError && health.error.traceId ? (
                      <span className="text-xs text-muted-foreground">
                        Код запроса: {health.error.traceId}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div>
                  <Button variant="outline" size="sm" onClick={() => void health.refetch()}>
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Повторить
                  </Button>
                </div>
              </div>
            ) : null}

            {health.isSuccess ? (
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                <span>Сервер доступен</span>
                <Badge variant="secondary">{health.data.data.status}</Badge>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
