import {
  ClipboardList,
  Clock,
  CreditCard,
  Inbox,
  RefreshCw,
  ServerCrash,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDashboardQuery } from '@/entities/dashboard/api/dashboardQueries';
import type { DashboardCounter } from '@/entities/dashboard/model/types';
import { ROLE_LABELS } from '@/entities/user/model/types';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const ROLE_DESCRIPTIONS: Record<string, string> = {
  ORGANIZER: 'Бюджет, обязательства, оплаты и ближайшие сроки по вашим мероприятиям.',
  PURCHASER: 'Свободные заявки и заявки, взятые вами в работу.',
  SUPPLIER: 'Активные приглашения и готовящиеся заказы.',
  COURIER: 'Свободные заказы, назначения и посылки в работе.',
  ADMIN: 'Регистрации, ожидающие проверки, и состояние пользователей.',
};

const COUNTER_ICONS: Record<string, typeof Wallet> = {
  budget: Wallet,
  committed: ClipboardList,
  paid: CreditCard,
  remaining: Wallet,
  freeRequests: ClipboardList,
  assignedRequests: ClipboardList,
  activeInvitations: ClipboardList,
  preparingOrders: CreditCard,
  freeOrders: ClipboardList,
  assignedOrders: ClipboardList,
  parcelsInWork: Inbox,
  pendingUsers: Clock,
  activeUsers: ClipboardList,
};

function formatCounter(counter: DashboardCounter): string {
  if (counter.amount !== null) {
    return formatMoney(counter.amount);
  }
  return String(counter.count ?? 0);
}

export function DashboardPage() {
  const auth = useAuth();
  const user = auth.user;
  const dashboard = useDashboardQuery(user?.id ?? null);

  if (user === null) {
    return null;
  }

  const data = dashboard.data?.data;

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Четверочка</h1>
          <Badge variant="secondary">{ROLE_LABELS[user.role]}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {ROLE_DESCRIPTIONS[user.role] ?? 'Персональная сводка по вашим задачам.'}
        </p>
      </header>

      {dashboard.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем сводку…
          </CardContent>
        </Card>
      ) : null}

      {dashboard.isError ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ServerCrash className="size-4 text-destructive" aria-hidden="true" />
              Не удалось загрузить сводку
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">{errorToMessage(dashboard.error)}</p>
            {dashboard.error instanceof ApiError && dashboard.error.traceId ? (
              <p className="text-xs text-muted-foreground">
                Код запроса: {dashboard.error.traceId}
              </p>
            ) : null}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void dashboard.refetch()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {data !== undefined ? (
        <>
          <section
            aria-label="Показатели"
            className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4"
          >
            {data.counters.map((counter) => {
              const Icon = COUNTER_ICONS[counter.key] ?? ClipboardList;
              return (
                <Card
                  key={counter.key}
                  className={cn('min-w-0', data.counters.length === 2 && 'lg:col-span-2')}
                >
                  <CardContent className="flex min-w-0 flex-col gap-2 p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 break-words">{counter.label}</span>
                    </div>
                    <p className="break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                      {formatCounter(counter)}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </section>

          {data.spending.length > 0 ? (
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Расходы по мероприятиям</CardTitle>
                <CardDescription>Лимит, обязательства, оплата и остаток.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-3 md:hidden">
                  {data.spending.map((item) => (
                    <li
                      key={item.eventId}
                      className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3 text-sm"
                    >
                      <span className="font-medium break-words">{item.eventName}</span>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                        <dt className="text-muted-foreground">Лимит</dt>
                        <dd className="text-right tabular-nums">{formatMoney(item.budget)}</dd>
                        <dt className="text-muted-foreground">Обязательства</dt>
                        <dd className="text-right tabular-nums">{formatMoney(item.committed)}</dd>
                        <dt className="text-muted-foreground">Оплачено</dt>
                        <dd className="text-right tabular-nums">{formatMoney(item.paid)}</dd>
                        <dt className="text-muted-foreground">Остаток</dt>
                        <dd className="text-right font-medium tabular-nums">
                          {formatMoney(item.remaining)}
                        </dd>
                      </dl>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[40rem] text-left text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="py-2 pr-4 font-medium">Мероприятие</th>
                        <th className="py-2 pr-4 text-right font-medium">Лимит</th>
                        <th className="py-2 pr-4 text-right font-medium">Обязательства</th>
                        <th className="py-2 pr-4 text-right font-medium">Оплачено</th>
                        <th className="py-2 text-right font-medium">Остаток</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.spending.map((item) => (
                        <tr key={item.eventId} className="border-b border-border last:border-0">
                          <td className="max-w-64 truncate py-2.5 pr-4">{item.eventName}</td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">
                            {formatMoney(item.budget)}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">
                            {formatMoney(item.committed)}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums">
                            {formatMoney(item.paid)}
                          </td>
                          <td className="py-2.5 text-right font-medium tabular-nums">
                            {formatMoney(item.remaining)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Ближайшие задачи</CardTitle>
                <CardDescription>То, что требует внимания в вашей роли.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.tasks.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                    <Inbox className="size-4 shrink-0" aria-hidden="true" />
                    Активных задач нет.
                  </div>
                ) : (
                  <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {data.tasks.map((task) => {
                      const content = (
                        <>
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="break-words text-sm font-medium">{task.title}</span>
                            {task.subtitle !== null ? (
                              <span className="break-words text-xs text-muted-foreground">
                                {task.subtitle}
                              </span>
                            ) : null}
                            {task.deadline !== null ? (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                                До {formatDateTime(task.deadline)}
                              </span>
                            ) : null}
                          </div>
                          <Badge variant="secondary" className="h-fit shrink-0 whitespace-nowrap">
                            {formatStatusLabel(task.status)}
                          </Badge>
                        </>
                      );
                      return (
                        <li key={`${task.kind}-${task.id}`} className="min-w-0">
                          {task.path.startsWith('/') ? (
                            <Link
                              to={task.path}
                              className="flex min-w-0 flex-wrap items-start justify-between gap-2 p-3 transition-colors hover:bg-muted/60"
                            >
                              {content}
                            </Link>
                          ) : (
                            <div className="flex min-w-0 items-start justify-between gap-2 p-3">
                              {content}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <CardTitle>Последние уведомления</CardTitle>
                  <CardDescription>События, связанные с вашей учётной записью.</CardDescription>
                </div>
                <Link
                  to="/notifications"
                  className="shrink-0 text-sm font-medium text-primary hover:underline"
                >
                  Все
                </Link>
              </CardHeader>
              <CardContent>
                {data.recent.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                    <Inbox className="size-4 shrink-0" aria-hidden="true" />
                    Уведомлений пока нет.
                  </div>
                ) : (
                  <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {data.recent.map((item) => (
                      <li key={item.id} className="flex min-w-0 flex-col gap-1 p-3 text-sm">
                        <span className="break-words">{item.text}</span>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatDateTime(item.createdAt)}</span>
                          {item.path?.startsWith('/') ? (
                            <Link to={item.path} className="text-primary hover:underline">
                              Открыть
                            </Link>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </main>
  );
}
