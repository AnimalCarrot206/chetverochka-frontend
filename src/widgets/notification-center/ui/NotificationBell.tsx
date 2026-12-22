import { Bell, Check, CheckCheck, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/model/auth-context';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsQuery,
} from '@/entities/notification/api/notificationQueries';
import { formatDateTime } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/cn';

export function NotificationBell() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const notifications = useNotificationsQuery(userId, { page: 1, pageSize: 5 });
  const markRead = useMarkNotificationRead(userId);
  const markAllRead = useMarkAllNotificationsRead(userId);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handlePointerDown = (event: MouseEvent): void => {
      if (containerRef.current !== null && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (userId === null) {
    return null;
  }

  const unreadCount = notifications.data?.meta.unreadCount ?? 0;
  const items = notifications.data?.data ?? [];
  const mutationError = markRead.error ?? markAllRead.error;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={unreadCount > 0 ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="relative inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold leading-5 text-primary-foreground"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Центр уведомлений"
          className="fixed inset-x-2 top-14 z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <span className="text-sm font-semibold">Уведомления</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={unreadCount === 0 || markAllRead.isPending}
              onClick={() => {
                markAllRead.mutate();
              }}
            >
              <CheckCheck className="size-4" aria-hidden="true" />
              Прочитать все
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {notifications.isPending ? (
              <div
                role="status"
                className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"
              >
                <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
                Загружаем уведомления…
              </div>
            ) : null}

            {notifications.isError ? (
              <div className="flex flex-col gap-3 px-4 py-4 text-sm">
                <p role="alert" className="text-destructive">
                  {errorToMessage(notifications.error)}
                </p>
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void notifications.refetch()}
                  >
                    Повторить
                  </Button>
                </div>
              </div>
            ) : null}

            {notifications.isSuccess && items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">Уведомлений пока нет.</p>
            ) : null}

            {items.length > 0 ? (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={cn(
                      'flex flex-col gap-1.5 px-4 py-3 text-sm',
                      item.readAt === null ? 'bg-muted/40' : '',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {item.readAt === null ? (
                        <span
                          className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                          aria-label="Не прочитано"
                        />
                      ) : null}
                      <p className="min-w-0 flex-1 break-words">{item.text}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{formatDateTime(item.createdAt)}</span>
                      {item.readAt === null ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-primary hover:underline disabled:opacity-50"
                          disabled={markRead.isPending}
                          onClick={() => {
                            markRead.mutate(item.id);
                          }}
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          Прочитать
                        </button>
                      ) : null}
                      {item.path?.startsWith('/') ? (
                        <Link
                          to={item.path}
                          className="text-primary hover:underline"
                          onClick={() => {
                            setOpen(false);
                          }}
                        >
                          Открыть
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}

            {mutationError !== null ? (
              <p role="alert" className="px-4 py-2 text-sm text-destructive">
                {errorToMessage(mutationError)}
              </p>
            ) : null}
          </div>

          <div className="border-t border-border px-4 py-2.5">
            <Link
              to="/notifications"
              className="text-sm font-medium text-primary hover:underline"
              onClick={() => {
                setOpen(false);
              }}
            >
              Все уведомления
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
