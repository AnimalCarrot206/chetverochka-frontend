import { RefreshCw, ScrollText } from 'lucide-react';
import { useState } from 'react';
import { useAdminAuditQuery } from '@/features/admin/api/adminQueries';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { formatDateTime } from '@/shared/lib/format';
import {
  AUDIT_ENTITY_LABELS,
  formatAuditActionLabel,
  formatAuditEntityLabel,
} from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;
const ENTITY_OPTIONS = Object.keys(AUDIT_ENTITY_LABELS);

function parseLocalDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfDayIso(value: string): string | null {
  const parsed = parseLocalDate(value);
  return parsed === null ? null : parsed.toISOString();
}

function endExclusiveIso(value: string): string | null {
  const parsed = parseLocalDate(value);
  if (parsed === null) {
    return null;
  }
  parsed.setDate(parsed.getDate() + 1);
  return parsed.toISOString();
}

function formatChanges(changes: Record<string, unknown>): string {
  try {
    return JSON.stringify(changes);
  } catch {
    return '—';
  }
}

export function AdminAuditPage() {
  const auth = useAuth();
  const [entityFilter, setEntityFilter] = useState('');
  const [actorInput, setActorInput] = useState('');
  const [appliedActor, setAppliedActor] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [filterError, setFilterError] = useState<string | null>(null);

  const fromIso = fromDate === '' ? undefined : startOfDayIso(fromDate);
  const toIso = toDate === '' ? undefined : endExclusiveIso(toDate);

  const query = useAdminAuditQuery({
    entity: entityFilter === '' ? undefined : entityFilter,
    actorId: appliedActor === '' ? undefined : appliedActor,
    from: fromIso ?? undefined,
    to: toIso ?? undefined,
    page,
    pageSize: PAGE_SIZE,
    sort: 'createdAt',
    direction: 'desc',
  });

  if (auth.user === null) {
    return null;
  }

  const entries = query.data?.data ?? [];
  const meta = query.data?.meta;

  const validateFilters = (actor: string, from: string, to: string): string | null => {
    if (from !== '' && parseLocalDate(from) === null) {
      return 'Укажите корректную дату начала периода';
    }
    if (to !== '' && parseLocalDate(to) === null) {
      return 'Укажите корректную дату окончания периода';
    }
    const fromBound = from === '' ? null : startOfDayIso(from);
    const toBound = to === '' ? null : endExclusiveIso(to);
    if (fromBound !== null && toBound !== null && fromBound >= toBound) {
      return 'Дата начала периода должна быть раньше даты окончания';
    }
    if (actor !== '' && !/^[0-9a-fA-F-]{36}$/.test(actor)) {
      return 'Укажите корректный ID пользователя (UUID)';
    }
    return null;
  };

  const applyFilters = (): void => {
    const actor = actorInput.trim();
    const error = validateFilters(actor, fromDate, toDate);
    setFilterError(error);
    if (error !== null) {
      return;
    }
    setAppliedActor(actor);
    setPage(1);
  };

  const resetFilters = (): void => {
    setEntityFilter('');
    setActorInput('');
    setAppliedActor('');
    setFromDate('');
    setToDate('');
    setPage(1);
    setFilterError(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Аудит</h1>
        <p className="text-sm text-muted-foreground">
          Журнал значимых действий пользователей и системы: сущность, действие, автор и изменения.
        </p>
      </header>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>Сущность, ID пользователя и период по дате события.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr_1fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters();
            }}
          >
            <FormField id="audit-filter-entity" label="Сущность">
              <select
                id="audit-filter-entity"
                className={controlClassName}
                value={entityFilter}
                onChange={(event) => {
                  setEntityFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все сущности</option>
                {ENTITY_OPTIONS.map((entity) => (
                  <option key={entity} value={entity}>
                    {formatAuditEntityLabel(entity)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="audit-filter-actor" label="ID пользователя">
              <input
                id="audit-filter-actor"
                type="text"
                className={controlClassName}
                placeholder="UUID автора действия"
                value={actorInput}
                onChange={(event) => {
                  setActorInput(event.target.value);
                  setFilterError(null);
                }}
              />
            </FormField>
            <FormField id="audit-filter-from" label="С даты">
              <input
                id="audit-filter-from"
                type="date"
                className={controlClassName}
                value={fromDate}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setFilterError(null);
                  setPage(1);
                }}
              />
            </FormField>
            <FormField id="audit-filter-to" label="По дату">
              <input
                id="audit-filter-to"
                type="date"
                className={controlClassName}
                value={toDate}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setFilterError(null);
                  setPage(1);
                }}
              />
            </FormField>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-1">
              <Button type="submit" className="min-w-24">
                Найти
              </Button>
              <Button type="button" variant="outline" onClick={resetFilters}>
                Сбросить
              </Button>
            </div>
          </form>
          {filterError !== null ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {filterError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем журнал аудита…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить журнал аудита</CardTitle>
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

      {query.isSuccess && entries.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <ScrollText className="size-6" aria-hidden="true" />
          <p>Записей аудита не найдено. Измените фильтры или сбросьте их.</p>
        </div>
      ) : null}

      {query.isSuccess && entries.length > 0 ? (
        <>
          {meta !== undefined ? (
            <p className="text-sm text-muted-foreground">Найдено записей: {meta.total}</p>
          ) : null}
          <Card className="min-w-0">
            <CardContent className="min-w-0 overflow-x-auto pt-5">
              <table className="w-full min-w-[960px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Дата</th>
                    <th className="py-2 pr-3 font-medium">Сущность</th>
                    <th className="py-2 pr-3 font-medium">Действие</th>
                    <th className="py-2 pr-3 font-medium">ID объекта</th>
                    <th className="py-2 pr-3 font-medium">Автор</th>
                    <th className="py-2 pr-3 font-medium">Код запроса</th>
                    <th className="py-2 font-medium">Изменения</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id} className="border-b border-border/60 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <Badge variant="secondary">{formatAuditEntityLabel(entry.entity)}</Badge>
                      </td>
                      <td className="max-w-56 py-2 pr-3 break-words">
                        <span className="block font-medium">
                          {formatAuditActionLabel(entry.action)}
                        </span>
                        <span className="text-xs text-muted-foreground">{entry.action}</span>
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs break-all">{entry.entityId}</td>
                      <td className="py-2 pr-3 font-mono text-xs break-all">
                        {entry.actorId ?? 'система'}
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs break-all">{entry.traceId}</td>
                      <td className="max-w-72 py-2 font-mono text-xs break-all text-muted-foreground">
                        {formatChanges(entry.changes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {meta !== undefined && meta.totalPages > 1 ? (
            <nav aria-label="Страницы аудита" className="flex items-center justify-between gap-2">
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
