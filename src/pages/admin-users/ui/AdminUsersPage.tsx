import { RefreshCw, ShieldCheck, UserCheck, UserX, Users } from 'lucide-react';
import { useState } from 'react';
import {
  ACCOUNT_STATUS_LABELS,
  ROLE_LABELS,
  type AccountStatus,
  type UserRole,
} from '@/entities/user/model/types';
import {
  useAdminUserAction,
  useAdminUsersQuery,
  type AdminUserAction,
} from '@/features/admin/api/adminQueries';
import type { AdminUser } from '@/features/admin/api/adminApi';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { ApiError } from '@/shared/api/client';
import { formatDateTime } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

const PAGE_SIZE = 20;
const ROLE_OPTIONS: UserRole[] = ['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'COURIER', 'ADMIN'];
const STATUS_OPTIONS: AccountStatus[] = ['UNVERIFIED', 'PENDING', 'ACTIVE', 'BLOCKED', 'REJECTED'];

interface PendingAction {
  userId: string;
  kind: 'reject' | 'block';
  version: number;
  reason: string;
}

function roleLabel(role: string): string {
  return role in ROLE_LABELS ? ROLE_LABELS[role as UserRole] : role;
}

function statusLabel(status: string): string {
  return status in ACCOUNT_STATUS_LABELS ? ACCOUNT_STATUS_LABELS[status as AccountStatus] : status;
}

export function AdminUsersPage() {
  const auth = useAuth();
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const query = useAdminUsersQuery({
    role: roleFilter === '' ? undefined : roleFilter,
    status: statusFilter === '' ? undefined : statusFilter,
    q: appliedSearch === '' ? undefined : appliedSearch,
    page,
    pageSize: PAGE_SIZE,
  });
  const actionMutation = useAdminUserAction();

  if (auth.user === null) {
    return null;
  }
  const currentUserId = auth.user.id;

  const users = query.data?.data ?? [];
  const meta = query.data?.meta;
  const actionError = actionMutation.error;

  const runAction = (action: AdminUserAction): void => {
    setActionMessage(null);
    actionMutation.mutate(action, {
      onSuccess: () => {
        setPendingAction(null);
        setReasonError(null);
        setActionMessage('Действие выполнено.');
      },
    });
  };

  const submitPendingAction = (): void => {
    if (pendingAction === null) {
      return;
    }
    const reason = pendingAction.reason.trim();
    if (reason === '') {
      setReasonError(
        pendingAction.kind === 'reject'
          ? 'Укажите причину отклонения'
          : 'Укажите причину блокировки',
      );
      return;
    }
    setReasonError(null);
    setActionMessage(null);
    actionMutation.mutate(
      {
        type: pendingAction.kind,
        id: pendingAction.userId,
        version: pendingAction.version,
        reason,
      },
      {
        onSuccess: () => {
          setPendingAction(null);
          setReasonError(null);
          setActionMessage('Действие выполнено.');
        },
      },
    );
  };

  const renderActions = (user: AdminUser) => {
    const isPending = actionMutation.isPending;
    const inlineAction = pendingAction?.userId === user.id ? pendingAction : null;

    return (
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {user.status === 'PENDING' ? (
            <>
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={() => {
                  runAction({ type: 'approve', id: user.id, version: user.version });
                }}
              >
                <UserCheck className="size-4" aria-hidden="true" />
                Одобрить
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => {
                  setPendingAction({
                    userId: user.id,
                    kind: 'reject',
                    version: user.version,
                    reason: '',
                  });
                }}
              >
                <UserX className="size-4" aria-hidden="true" />
                Отклонить
              </Button>
            </>
          ) : null}

          {user.status === 'ACTIVE' && user.id !== currentUserId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => {
                setPendingAction({
                  userId: user.id,
                  kind: 'block',
                  version: user.version,
                  reason: '',
                });
              }}
            >
              <UserX className="size-4" aria-hidden="true" />
              Заблокировать
            </Button>
          ) : null}

          {user.status === 'BLOCKED' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => {
                runAction({ type: 'unblock', id: user.id, version: user.version });
              }}
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Разблокировать
            </Button>
          ) : null}
        </div>

        {inlineAction !== null ? (
          <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-background p-3">
            <FormField
              id={`reason-${user.id}`}
              label={inlineAction.kind === 'reject' ? 'Причина отклонения' : 'Причина блокировки'}
              error={reasonError ?? undefined}
            >
              <textarea
                id={`reason-${user.id}`}
                rows={2}
                maxLength={1000}
                className={controlClassName}
                value={inlineAction.reason}
                autoFocus
                aria-invalid={reasonError !== null ? true : undefined}
                onChange={(event) => {
                  setReasonError(null);
                  setPendingAction({ ...inlineAction, reason: event.target.value });
                }}
              />
            </FormField>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" disabled={isPending} onClick={submitPendingAction}>
                {isPending
                  ? 'Отправляем…'
                  : inlineAction.kind === 'reject'
                    ? 'Подтвердить отклонение'
                    : 'Подтвердить блокировку'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() => {
                  setPendingAction(null);
                  setReasonError(null);
                }}
              >
                Отмена
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Пользователи</h1>
        <p className="text-sm text-muted-foreground">
          Одобрение регистраций, блокировка и разблокировка учётных записей.
        </p>
      </header>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>Поиск по email или имени, роль и статус.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <FormField id="admin-filter-role" label="Роль">
              <select
                id="admin-filter-role"
                className={controlClassName}
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все роли</option>
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="admin-filter-status" label="Статус">
              <select
                id="admin-filter-status"
                className={controlClassName}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все статусы</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {ACCOUNT_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="admin-filter-q" label="Поиск">
              <input
                id="admin-filter-q"
                type="search"
                className={controlClassName}
                placeholder="Email или имя"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                }}
              />
            </FormField>

            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
              <Button type="submit" className="min-w-24">
                Найти
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRoleFilter('');
                  setStatusFilter('');
                  setSearchInput('');
                  setAppliedSearch('');
                  setPage(1);
                  setPendingAction(null);
                  setReasonError(null);
                  setActionMessage(null);
                }}
              >
                Сбросить
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {actionMessage !== null ? (
        <p
          role="status"
          className="rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 text-sm"
        >
          {actionMessage}
        </p>
      ) : null}

      {actionError !== null ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm"
        >
          <p>
            {actionError instanceof ApiError && actionError.status === 409
              ? `${actionError.message}. Данные пользователя изменились — обновите список и повторите действие.`
              : errorToMessage(actionError)}
          </p>
          {actionError instanceof ApiError && actionError.traceId ? (
            <p className="text-xs text-muted-foreground">Код запроса: {actionError.traceId}</p>
          ) : null}
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Обновить список
            </Button>
          </div>
        </div>
      ) : null}

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем пользователей…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить пользователей</CardTitle>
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

      {query.isSuccess && users.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <Users className="size-6" aria-hidden="true" />
          <p>Пользователи не найдены. Измените фильтры или сбросьте поиск.</p>
        </div>
      ) : null}

      {users.length > 0 && meta !== undefined ? (
        <>
          <p className="text-sm text-muted-foreground">Найдено: {meta.total}</p>
          <ul className="flex min-w-0 flex-col gap-3">
            {users.map((user) => (
              <li key={user.id} className="min-w-0">
                <Card className="min-w-0">
                  <CardContent className="flex min-w-0 flex-col gap-3 p-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="break-words text-sm font-semibold">{user.fullName}</span>
                        <span className="break-all text-sm text-muted-foreground">
                          {user.email}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary">{roleLabel(user.role)}</Badge>
                        <StatusBadge status={user.status} label={statusLabel(user.status)} />
                      </div>
                    </div>
                    <dl className="grid grid-cols-1 gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                      <div className="flex flex-wrap gap-1">
                        <dt>Телефон:</dt>
                        <dd className="break-words text-foreground">{user.phone ?? 'не указан'}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Регистрация:</dt>
                        <dd className="text-foreground">{formatDateTime(user.createdAt)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Версия:</dt>
                        <dd className="text-foreground">{user.version}</dd>
                      </div>
                      {user.supplier !== null ? (
                        <div className="flex flex-wrap gap-1">
                          <dt>Поставщик:</dt>
                          <dd className="break-words text-foreground">
                            {user.supplier.name} · {user.supplier.pickupAddress}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                    {renderActions(user)}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          {meta.totalPages > 1 ? (
            <nav
              aria-label="Страницы пользователей"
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
