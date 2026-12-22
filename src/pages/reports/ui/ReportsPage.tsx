import { Download, FileSpreadsheet, RefreshCw, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useEventsQuery } from '@/features/events/api/eventQueries';
import { useReportsExport, useReportsRequestsQuery } from '@/features/reports/api/reportQueries';
import type { ReportExportFormat } from '@/features/reports/api/reportApi';
import { formatMoney } from '@/shared/lib/format';
import { REQUEST_STATUS_LABELS, formatDate } from '@/shared/lib/labels';
import { saveBlob } from '@/shared/lib/download';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;
const STATUS_OPTIONS = Object.keys(REQUEST_STATUS_LABELS);

function requestStatusLabel(status: string): string {
  return REQUEST_STATUS_LABELS[status] ?? status;
}

function toDateInput(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

export function ReportsPage() {
  const auth = useAuth();
  const today = new Date();
  const defaultFrom = toDateInput(new Date(today.getFullYear(), today.getMonth(), 1));
  const defaultTo = toDateInput(today);

  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [eventId, setEventId] = useState('');
  const [status, setStatus] = useState('');
  const [closedOnly, setClosedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<ReportExportFormat | null>(null);

  const fromIso = startOfDayIso(fromDate) ?? '';
  const toIso = endExclusiveIso(toDate) ?? '';

  const eventsQuery = useEventsQuery({ page: 1, pageSize: 100 });
  const events = eventsQuery.data?.data ?? [];

  const filterError =
    fromIso === ''
      ? 'Укажите корректную дату начала периода'
      : toIso === ''
        ? 'Укажите корректную дату окончания периода'
        : fromIso >= toIso
          ? 'Дата начала периода должна быть раньше даты окончания'
          : null;

  const query = useReportsRequestsQuery({
    from: fromIso,
    to: toIso,
    eventId: eventId === '' ? undefined : eventId,
    status: status === '' ? undefined : status,
    closedOnly: closedOnly ? true : undefined,
    page,
    pageSize: PAGE_SIZE,
    sort: 'createdAt',
    direction: 'desc',
  });
  const exportMutation = useReportsExport();

  if (auth.user === null) {
    return null;
  }

  const rows = query.data?.data ?? [];
  const meta = query.data?.meta;
  const totals = query.data?.totals;

  const resetFilters = (): void => {
    setFromDate(defaultFrom);
    setToDate(defaultTo);
    setEventId('');
    setStatus('');
    setClosedOnly(false);
    setPage(1);
    setExportError(null);
    setExportMessage(null);
  };

  const handleExport = (format: ReportExportFormat): void => {
    setExportError(null);
    setExportMessage(null);
    if (filterError !== null) {
      setExportError(filterError);
      return;
    }
    setExportingFormat(format);
    exportMutation.mutate(
      {
        from: fromIso,
        to: toIso,
        eventId: eventId === '' ? undefined : eventId,
        status: status === '' ? undefined : status,
        closedOnly: closedOnly ? true : undefined,
        format,
      },
      {
        onSuccess: (result) => {
          saveBlob(result.blob, result.filename ?? `requests-report.${format}`);
          setExportMessage(`Отчёт экспортирован в ${format.toUpperCase()}.`);
        },
        onError: (error: unknown) => {
          setExportError(errorToMessage(error));
        },
        onSettled: () => {
          setExportingFormat(null);
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Отчёты</h1>
        <p className="text-sm text-muted-foreground">
          Отчёт по заявкам за период: статусы, суммы обязательств и оплат, экспорт в CSV и XLSX.
        </p>
      </header>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>
            Период по дате создания заявки, мероприятие, статус и признак закрытых заявок.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_1fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              void query.refetch();
            }}
          >
            <FormField id="reports-from" label="С даты">
              <input
                id="reports-from"
                type="date"
                className={controlClassName}
                value={fromDate}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setPage(1);
                }}
              />
            </FormField>
            <FormField id="reports-to" label="По дату">
              <input
                id="reports-to"
                type="date"
                className={controlClassName}
                value={toDate}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setPage(1);
                }}
              />
            </FormField>
            <FormField id="reports-event" label="Мероприятие">
              <select
                id="reports-event"
                className={controlClassName}
                value={eventId}
                onChange={(event) => {
                  setEventId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все мероприятия</option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="reports-status" label="Статус">
              <select
                id="reports-status"
                className={controlClassName}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все статусы</option>
                {STATUS_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {requestStatusLabel(value)}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-1">
              <Button type="submit" className="min-w-24">
                Применить
              </Button>
              <Button type="button" variant="outline" onClick={resetFilters}>
                <RotateCcw className="size-4" aria-hidden="true" />
                Сбросить
              </Button>
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-5">
              <input
                id="reports-closed-only"
                type="checkbox"
                checked={closedOnly}
                onChange={(event) => {
                  setClosedOnly(event.target.checked);
                  setPage(1);
                }}
              />
              Только закрытые заявки (завершённые и архивные с приёмкой)
            </label>
          </form>
          {filterError !== null ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {filterError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exportingFormat !== null || filterError !== null}
            onClick={() => {
              handleExport('csv');
            }}
          >
            <Download className="size-4" aria-hidden="true" />
            {exportingFormat === 'csv' ? 'Готовим CSV…' : 'Экспорт CSV'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exportingFormat !== null || filterError !== null}
            onClick={() => {
              handleExport('xlsx');
            }}
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            {exportingFormat === 'xlsx' ? 'Готовим XLSX…' : 'Экспорт XLSX'}
          </Button>
        </div>
        {meta !== undefined ? (
          <p className="text-sm text-muted-foreground">Найдено заявок: {meta.total}</p>
        ) : null}
      </div>

      {exportMessage !== null ? (
        <p
          role="status"
          className="rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 text-sm"
        >
          {exportMessage}
        </p>
      ) : null}
      {exportError !== null ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm"
        >
          {exportError}
        </p>
      ) : null}

      {query.isPending && filterError === null ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем отчёт…
          </CardContent>
        </Card>
      ) : null}

      {query.isError && filterError === null ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить отчёт</CardTitle>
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

      {query.isSuccess && rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <p>Заявок за выбранный период не найдено. Измените фильтры.</p>
        </div>
      ) : null}

      {query.isSuccess && rows.length > 0 ? (
        <>
          <Card className="min-w-0">
            <CardContent className="min-w-0 overflow-x-auto pt-5">
              <table className="w-full min-w-[1100px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Номер</th>
                    <th className="py-2 pr-3 font-medium">Мероприятие</th>
                    <th className="py-2 pr-3 font-medium">Заявка</th>
                    <th className="py-2 pr-3 font-medium">Статус</th>
                    <th className="py-2 pr-3 font-medium">Создана</th>
                    <th className="py-2 pr-3 font-medium">Срок поставки</th>
                    <th className="py-2 pr-3 font-medium">Организатор</th>
                    <th className="py-2 pr-3 font-medium">Закупщик</th>
                    <th className="py-2 pr-3 text-right font-medium">Лимит</th>
                    <th className="py-2 pr-3 text-right font-medium">Обязательства</th>
                    <th className="py-2 pr-3 text-right font-medium">Оплачено</th>
                    <th className="py-2 pr-3 text-right font-medium">Остаток к оплате</th>
                    <th className="py-2 font-medium">Приёмка</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.number} className="border-b border-border/60 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap font-medium">{row.number}</td>
                      <td className="max-w-56 py-2 pr-3 break-words">{row.eventName}</td>
                      <td className="max-w-56 py-2 pr-3 break-words">{row.title}</td>
                      <td className="py-2 pr-3">
                        <Badge variant="secondary">{requestStatusLabel(row.status)}</Badge>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(row.createdAt)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(row.deadline)}</td>
                      <td className="max-w-44 py-2 pr-3 break-words">{row.organizerName}</td>
                      <td className="max-w-44 py-2 pr-3 break-words">
                        {row.purchaserName ?? '—'}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(row.budgetLimit)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(row.committed)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(row.paid)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(row.remainingToPay)}
                      </td>
                      <td className="py-2 whitespace-nowrap">
                        {row.acceptedAt === null ? '—' : formatDate(row.acceptedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {totals !== undefined ? (
                  <tfoot data-testid="reports-totals">
                    <tr className="border-t-2 border-border font-semibold">
                      <td className="py-2 pr-3" colSpan={8}>
                        Итого
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(totals.budgetLimit)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(totals.committed)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(totals.paid)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatMoney(totals.remainingToPay)}
                      </td>
                      <td className="py-2" />
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </CardContent>
          </Card>

          {meta !== undefined && meta.totalPages > 1 ? (
            <nav aria-label="Страницы отчёта" className="flex items-center justify-between gap-2">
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
