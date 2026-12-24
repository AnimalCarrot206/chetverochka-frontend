import { Inbox, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useClaimRequest, useFreeRequestsQuery } from '@/features/requests/api/requestQueries';
import { ApiError } from '@/shared/api/client';
import { formatDateTime } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;

export function FreeRequestsPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useFreeRequestsQuery({
    q: appliedSearch === '' ? undefined : appliedSearch,
    page,
    pageSize: PAGE_SIZE,
  });
  const claimMutation = useClaimRequest();

  if (auth.user === null) {
    return null;
  }

  const items = query.data?.data ?? [];
  const meta = query.data?.meta;

  const claim = (requestId: string, version: number): void => {
    setError(null);
    setClaimingId(requestId);
    claimMutation.mutate(
      { requestId, version },
      {
        onSuccess: (response) => {
          setClaimingId(null);
          void navigate(`/requests/${response.data.id}`);
        },
        onError: (mutationError: unknown) => {
          setClaimingId(null);
          if (mutationError instanceof ApiError && mutationError.code === 'ALREADY_CLAIMED') {
            setError('Заявка уже взята другим закупщиком. Список обновлён.');
            void query.refetch();
            return;
          }
          if (mutationError instanceof ApiError && mutationError.code === 'VERSION_CONFLICT') {
            setError('Заявка уже изменилась. Список обновлён, попробуйте снова.');
            void query.refetch();
            return;
          }
          setError(errorToMessage(mutationError));
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Свободные заявки</h1>
        <p className="text-sm text-muted-foreground">
          Опубликованные заявки, которые ещё не взяты в работу. Взятая заявка закрепляется за вами.
        </p>
      </header>

      {error !== null ? (
        <AuthAlert variant="warning" title="Не удалось взять заявку">
          {error}
        </AuthAlert>
      ) : null}

      <Card className="min-w-0">
        <CardContent className="pt-5">
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[1.4fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <FormField id="free-requests-q" label="Поиск">
              <input
                id="free-requests-q"
                type="search"
                className={controlClassName}
                placeholder="REQ-000001 или название"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                }}
              />
            </FormField>
            <div className="flex items-end gap-2">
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
            Загружаем свободные заявки…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заявки</CardTitle>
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

      {query.isSuccess && items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <Inbox className="size-6" aria-hidden="true" />
          <p>Свободных заявок нет. Загляните позже или измените поиск.</p>
        </div>
      ) : null}

      {items.length > 0 && meta !== undefined ? (
        <>
          <p className="text-sm text-muted-foreground">Найдено: {meta.total}</p>
          <ul className="flex min-w-0 flex-col gap-3">
            {items.map((item) => (
              <li key={item.id} className="min-w-0">
                <Card className="min-w-0">
                  <CardContent className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold">
                          {item.number} · {item.title}
                        </span>
                        <StatusBadge status="NEW" />
                      </div>
                      <span className="text-xs text-muted-foreground">
                        Срок: {formatDateTime(item.deadline)} · Позиций: {item.itemCount}
                      </span>
                    </div>
                    <Button
                      type="button"
                      disabled={claimingId === item.id}
                      onClick={() => {
                        claim(item.id, item.version);
                      }}
                    >
                      {claimingId === item.id ? 'Берём…' : 'Взять в работу'}
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          {meta.totalPages > 1 ? (
            <nav
              aria-label="Страницы свободных заявок"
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
    </main>
  );
}
