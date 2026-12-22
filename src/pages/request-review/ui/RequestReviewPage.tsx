import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { RevisionsPanel } from '@/features/offers/ui/RevisionsPanel';
import { useRequestQuery } from '@/features/requests/api/requestQueries';
import { ApiError } from '@/shared/api/client';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function RequestReviewPage() {
  const auth = useAuth();
  const params = useParams<{ id: string }>();
  const requestId = params.id ?? '';
  const query = useRequestQuery(requestId);

  if (auth.user === null) {
    return null;
  }

  if (query.isPending) {
    return (
      <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to={`/requests/${requestId}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К заявке
        </Link>
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем смету…
          </CardContent>
        </Card>
      </main>
    );
  }

  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to={`/requests/${requestId}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К заявке
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>{notFound ? 'Заявка не найдена' : 'Не удалось загрузить заявку'}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">
              {notFound
                ? 'Заявка недоступна вашей учётной записи или удалена.'
                : errorToMessage(query.error)}
            </p>
            {!notFound ? (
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
            ) : null}
          </CardContent>
        </Card>
      </main>
    );
  }

  const request = query.data.data;

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={`/requests/${requestId}`}
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />К заявке
          </Link>
          <Link
            to={`/requests/${requestId}/comparison`}
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Сравнение предложений
          </Link>
        </div>
        <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="break-words text-2xl font-semibold tracking-tight">
              Согласование сметы
            </h1>
            <p className="break-words text-sm text-muted-foreground">
              {request.number} · {request.title}
            </p>
          </div>
          <Badge variant="secondary">{formatStatusLabel(request.status)}</Badge>
        </header>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Параметры заявки</CardTitle>
          <CardDescription>
            Раунд {request.round} · актуальная версия сметы №{request.revisionNo}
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
              <dt className="text-xs text-muted-foreground">Зарезервировано</dt>
              <dd>{formatMoney(request.committed)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <RevisionsPanel requestId={request.id} />
    </main>
  );
}
