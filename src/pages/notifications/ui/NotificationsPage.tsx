import { Bell, Check, CheckCheck, ChevronLeft, ChevronRight, Inbox, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsQuery,
} from '@/entities/notification/api/notificationQueries';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { formatDateTime } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

type NotificationFilter = 'all' | 'unread';

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [page, setPage] = useState(1);

  const notifications = useNotificationsQuery(userId, {
    unread: filter === 'unread' ? true : undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const markRead = useMarkNotificationRead(userId);
  const markAllRead = useMarkAllNotificationsRead(userId);

  const meta = notifications.data?.meta;
  const currentPage =
    meta !== undefined && meta.totalPages > 0 ? Math.min(page, meta.totalPages) : page;

  if (auth.user === null) {
    return null;
  }

  const items = notifications.data?.data ?? [];
  const mutationError = markRead.error ?? markAllRead.error;

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Уведомления</h1>
          <p className="text-sm text-muted-foreground">
            {meta !== undefined
              ? `Всего: ${meta.total}, непрочитанных: ${meta.unreadCount}`
              : 'События по вашим заявкам, заказам и учётной записи.'}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={(meta?.unreadCount ?? 0) === 0 || markAllRead.isPending}
          onClick={() => {
            markAllRead.mutate();
          }}
        >
          <CheckCheck className="size-4" aria-hidden="true" />
          {markAllRead.isPending ? 'Отмечаем…' : 'Прочитать все'}
        </Button>
      </header>

      <div
        role="group"
        aria-label="Фильтр уведомлений"
        className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-border bg-card p-1"
      >
        {(
          [
            { value: 'all', label: 'Все' },
            { value: 'unread', label: 'Непрочитанные' },
          ] as const
        ).map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() => {
              setFilter(option.value);
              setPage(1);
            }}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              filter === option.value
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {mutationError !== null ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorToMessage(mutationError)}
        </p>
      ) : null}

      {notifications.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем уведомления…
          </CardContent>
        </Card>
      ) : null}

      {notifications.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить уведомления</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">{errorToMessage(notifications.error)}</p>
            {notifications.error instanceof ApiError && notifications.error.traceId ? (
              <p className="text-xs text-muted-foreground">
                Код запроса: {notifications.error.traceId}
              </p>
            ) : null}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void notifications.refetch()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {notifications.isSuccess && items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <Inbox className="size-6" aria-hidden="true" />
          <p>{filter === 'unread' ? 'Непрочитанных уведомлений нет.' : 'Уведомлений пока нет.'}</p>
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul className="flex min-w-0 flex-col gap-3">
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <Card className={cn('min-w-0', item.readAt === null && 'border-primary/40')}>
                <CardContent className="flex min-w-0 flex-col gap-2 p-4">
                  <div className="flex items-start gap-2">
                    {item.readAt === null ? (
                      <span
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                        aria-label="Не прочитано"
                      />
                    ) : (
                      <Bell
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <p className="min-w-0 flex-1 break-words text-sm font-medium">{item.text}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-4 text-xs text-muted-foreground">
                    <span>{formatDateTime(item.createdAt)}</span>
                    {item.readAt === null ? (
                      <span>Не прочитано</span>
                    ) : (
                      <span>Прочитано {formatDateTime(item.readAt)}</span>
                    )}
                    {item.path?.startsWith('/') ? (
                      <Link to={item.path} className="font-medium text-primary hover:underline">
                        Открыть
                      </Link>
                    ) : null}
                    {item.readAt === null ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50"
                        disabled={markRead.isPending}
                        onClick={() => {
                          markRead.mutate(item.id);
                        }}
                      >
                        <Check className="size-3.5" aria-hidden="true" />
                        Отметить прочитанным
                      </button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}

      {meta !== undefined && meta.totalPages > 1 ? (
        <nav aria-label="Страницы уведомлений" className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => {
              setPage(Math.max(1, currentPage - 1));
            }}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Назад
          </Button>
          <span className="text-sm text-muted-foreground">
            Страница {meta.page} из {meta.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= meta.totalPages}
            onClick={() => {
              setPage(currentPage + 1);
            }}
          >
            Вперёд
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </main>
  );
}
