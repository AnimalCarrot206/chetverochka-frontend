import { ClipboardList, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useEventsQuery } from '@/features/events/api/eventQueries';
import { useCreateRequest, useRequestsQuery } from '@/features/requests/api/requestQueries';
import { ApiError } from '@/shared/api/client';
import { cn } from '@/shared/lib/cn';
import { dateTimeLocalToIso } from '@/shared/lib/datetime';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { REQUEST_STATUS_LABELS, formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;
const REQUEST_STATUSES = Object.keys(REQUEST_STATUS_LABELS);
const MONEY_PATTERN = /^\d{1,14}(\.\d{1,2})?$/;

interface DraftFormValues {
  eventId: string;
  title: string;
  deadline: string;
  budgetLimit: string;
  note: string;
}

type DraftField = keyof DraftFormValues;

const EMPTY_DRAFT: DraftFormValues = {
  eventId: '',
  title: '',
  deadline: '',
  budgetLimit: '',
  note: '',
};

function validateDraft(values: DraftFormValues): {
  errors: Partial<Record<DraftField, string>>;
  body: {
    eventId: string;
    title: string;
    deadline: string;
    budgetLimit: string;
    note?: string;
  } | null;
} {
  const errors: Partial<Record<DraftField, string>> = {};
  if (values.eventId === '') {
    errors.eventId = 'Выберите мероприятие';
  }
  if (values.title.trim() === '') {
    errors.title = 'Укажите название заявки';
  }
  const deadline = dateTimeLocalToIso(values.deadline);
  if (deadline === null) {
    errors.deadline = 'Укажите срок поставки';
  }
  const budget = values.budgetLimit.trim();
  if (!MONEY_PATTERN.test(budget) || Number(budget) <= 0) {
    errors.budgetLimit = 'Укажите положительный лимит, например 50000.00';
  }
  if (values.note.trim().length > 1000) {
    errors.note = 'Примечание не может быть длиннее 1000 символов';
  }
  if (Object.keys(errors).length > 0 || deadline === null) {
    return { errors, body: null };
  }
  const note = values.note.trim();
  return {
    errors,
    body: {
      eventId: values.eventId,
      title: values.title.trim(),
      deadline,
      budgetLimit: budget,
      ...(note === '' ? {} : { note }),
    },
  };
}

function DraftForm({ onCreated }: { onCreated: (id: string) => void }) {
  const eventsQuery = useEventsQuery({ page: 1, pageSize: 100 });
  const createMutation = useCreateRequest();
  const [form, setForm] = useState<DraftFormValues>(EMPTY_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<DraftField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const updateField = (field: DraftField, value: string): void => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setFormError(null);
  };

  const submit = (): void => {
    setFormError(null);
    const validation = validateDraft(form);
    if (validation.body === null) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    createMutation.mutate(validation.body, {
      onSuccess: (response) => {
        onCreated(response.data.id);
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError && error.status === 400) {
          const serverFields = getServerFieldErrors(error);
          const mapped: Partial<Record<DraftField, string>> = {};
          for (const field of Object.keys(EMPTY_DRAFT) as DraftField[]) {
            if (serverFields[field] !== undefined) {
              mapped[field] = serverFields[field];
            }
          }
          if (Object.keys(mapped).length > 0) {
            setFieldErrors(mapped);
            return;
          }
        }
        setFormError(errorToMessage(error));
      },
    });
  };

  const events = eventsQuery.data?.data ?? [];

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Новый черновик заявки</CardTitle>
        <CardDescription>
          Черновик можно дополнить позициями, затем опубликовать для закупщиков.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        {formError !== null ? <AuthAlert variant="error">{formError}</AuthAlert> : null}
        <form
          className="flex min-w-0 flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <FormField id="request-event" label="Мероприятие" error={fieldErrors.eventId}>
            <select
              id="request-event"
              className={controlClassName}
              value={form.eventId}
              aria-invalid={fieldErrors.eventId !== undefined ? true : undefined}
              onChange={(event) => {
                updateField('eventId', event.target.value);
              }}
            >
              <option value="">Выберите мероприятие</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="request-title" label="Название" error={fieldErrors.title}>
            <input
              id="request-title"
              type="text"
              className={controlClassName}
              maxLength={255}
              placeholder="Например, закупка посуды для конференции"
              value={form.title}
              aria-invalid={fieldErrors.title !== undefined ? true : undefined}
              onChange={(event) => {
                updateField('title', event.target.value);
              }}
            />
          </FormField>
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="request-deadline" label="Срок поставки" error={fieldErrors.deadline}>
              <input
                id="request-deadline"
                type="datetime-local"
                className={controlClassName}
                value={form.deadline}
                aria-invalid={fieldErrors.deadline !== undefined ? true : undefined}
                onChange={(event) => {
                  updateField('deadline', event.target.value);
                }}
              />
            </FormField>
            <FormField
              id="request-budget"
              label="Лимит, ₽"
              hint="Например, 50000.00"
              error={fieldErrors.budgetLimit}
            >
              <input
                id="request-budget"
                type="text"
                inputMode="decimal"
                className={controlClassName}
                value={form.budgetLimit}
                aria-invalid={fieldErrors.budgetLimit !== undefined ? true : undefined}
                onChange={(event) => {
                  updateField('budgetLimit', event.target.value);
                }}
              />
            </FormField>
          </div>
          <FormField id="request-note" label="Примечание" error={fieldErrors.note}>
            <textarea
              id="request-note"
              rows={3}
              maxLength={1000}
              className={controlClassName}
              value={form.note}
              aria-invalid={fieldErrors.note !== undefined ? true : undefined}
              onChange={(event) => {
                updateField('note', event.target.value);
              }}
            />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Создаём…' : 'Создать черновик'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function EventFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const eventsQuery = useEventsQuery({ page: 1, pageSize: 100 });
  const events = eventsQuery.data?.data ?? [];
  return (
    <FormField id="requests-filter-event" label="Мероприятие">
      <select
        id="requests-filter-event"
        className={controlClassName}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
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
  );
}

export function RequestsPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const isOrganizer = auth.user?.role === 'ORGANIZER';
  const [eventFilter, setEventFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);

  const query = useRequestsQuery({
    ...(isOrganizer && eventFilter !== '' ? { eventId: eventFilter } : {}),
    status: statusFilter === '' ? undefined : statusFilter,
    q: appliedSearch === '' ? undefined : appliedSearch,
    page,
    pageSize: PAGE_SIZE,
  });

  if (auth.user === null) {
    return null;
  }

  const requests = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Заявки</h1>
          <p className="text-sm text-muted-foreground">
            {isOrganizer
              ? 'Черновики, публикация и контроль закупок ваших мероприятий.'
              : 'Заявки, назначенные вам в работу.'}
          </p>
        </div>
        {isOrganizer ? (
          <Button
            type="button"
            onClick={() => {
              setShowForm((value) => !value);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {showForm ? 'Скрыть форму' : 'Создать черновик'}
          </Button>
        ) : null}
      </header>

      {isOrganizer && showForm ? (
        <DraftForm
          onCreated={(id) => {
            void navigate(`/requests/${id}`);
          }}
        />
      ) : null}

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>Поиск по номеру, названию и примечанию.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className={cn(
              'grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2',
              isOrganizer ? 'lg:grid-cols-[1fr_1fr_1.4fr_auto]' : 'lg:grid-cols-[1fr_1.4fr_auto]',
            )}
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
          >
            {isOrganizer ? (
              <EventFilter
                value={eventFilter}
                onChange={(value) => {
                  setEventFilter(value);
                  setPage(1);
                }}
              />
            ) : null}
            <FormField id="requests-filter-status" label="Статус">
              <select
                id="requests-filter-status"
                className={controlClassName}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все статусы</option>
                {REQUEST_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {formatStatusLabel(status)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="requests-filter-q" label="Поиск">
              <input
                id="requests-filter-q"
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
                  setEventFilter('');
                  setStatusFilter('');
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
            Загружаем заявки…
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

      {query.isSuccess && requests.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <ClipboardList className="size-6" aria-hidden="true" />
          <p>
            {isOrganizer
              ? 'Заявок пока нет. Создайте первый черновик или измените фильтры.'
              : 'Назначенных вам заявок пока нет.'}
          </p>
        </div>
      ) : null}

      {requests.length > 0 && meta !== undefined ? (
        <>
          <p className="text-sm text-muted-foreground">Найдено: {meta.total}</p>
          <ul className="flex min-w-0 flex-col gap-3">
            {requests.map((item) => (
              <li key={item.id} className="min-w-0">
                <Card className="min-w-0">
                  <CardContent className="flex min-w-0 flex-col gap-3 p-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <Link
                          to={`/requests/${item.id}`}
                          className="break-words text-base font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          {item.number} · {item.title}
                        </Link>
                        <span className="text-xs text-muted-foreground">
                          Срок: {formatDateTime(item.deadline)}
                        </span>
                      </div>
                      <Badge variant="secondary">{formatStatusLabel(item.status)}</Badge>
                    </div>
                    <dl className="grid grid-cols-1 gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                      <div className="flex flex-wrap gap-1">
                        <dt>Лимит:</dt>
                        <dd className="text-foreground">{formatMoney(item.budgetLimit)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Резерв:</dt>
                        <dd className="text-foreground">{formatMoney(item.committed)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Раунд:</dt>
                        <dd className="text-foreground">{item.round}</dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          {meta.totalPages > 1 ? (
            <nav aria-label="Страницы заявок" className="flex items-center justify-between gap-2">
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
