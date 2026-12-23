import { CalendarDays, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { useCreateEvent, useEventsQuery } from '@/features/events/api/eventQueries';
import {
  EMPTY_EVENT_FORM,
  EVENT_FORM_FIELDS,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from '@/features/events/lib/eventForm';
import { ApiError } from '@/shared/api/client';
import type { AddressParts } from '@/shared/lib/address';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { AddressFields } from '@/shared/ui/AddressFields';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const PAGE_SIZE = 20;
const EVENT_STATUSES = ['PLANNING', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'ARCHIVED'] as const;

export function EventsPage() {
  const auth = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<EventFormValues>(EMPTY_EVENT_FORM);
  const [fieldErrors, setFieldErrors] = useState<EventFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const query = useEventsQuery({
    status: statusFilter === '' ? undefined : statusFilter,
    q: appliedSearch === '' ? undefined : appliedSearch,
    page,
    pageSize: PAGE_SIZE,
  });
  const createMutation = useCreateEvent();

  if (auth.user === null) {
    return null;
  }

  const events = query.data?.data ?? [];
  const meta = query.data?.meta;

  const updateField = (field: keyof EventFormValues, value: string): void => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setFormError(null);
  };

  const updateAddress = (address: AddressParts): void => {
    setForm((previous) => ({ ...previous, address }));
    setFieldErrors((previous) => ({
      ...previous,
      city: undefined,
      street: undefined,
      house: undefined,
      office: undefined,
      address: undefined,
    }));
    setFormError(null);
  };

  const submitCreate = (): void => {
    setSuccess(null);
    setFormError(null);
    const validation = validateEventForm(form);
    if (validation.body === null) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    createMutation.mutate(validation.body, {
      onSuccess: () => {
        setForm(EMPTY_EVENT_FORM);
        setShowForm(false);
        setSuccess('Мероприятие создано.');
        void query.refetch();
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError && error.status === 400) {
          const serverFields = getServerFieldErrors(error);
          const mapped: EventFormErrors = {};
          for (const field of EVENT_FORM_FIELDS) {
            if (serverFields[field] !== undefined) {
              mapped[field] = serverFields[field];
            }
          }
          if (serverFields.location !== undefined) {
            mapped.address = serverFields.location;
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

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Мероприятия</h1>
          <p className="text-sm text-muted-foreground">
            Планирование, бюджеты и статусы ваших мероприятий.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setShowForm((value) => !value);
            setFormError(null);
            setFieldErrors({});
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {showForm ? 'Скрыть форму' : 'Создать мероприятие'}
        </Button>
      </header>

      {showForm ? (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Новое мероприятие</CardTitle>
            <CardDescription>
              Даты и время указываются в вашем локальном часовом поясе.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-w-0 flex-col gap-4">
            {formError !== null ? <AuthAlert variant="error">{formError}</AuthAlert> : null}
            <form
              className="flex min-w-0 flex-col gap-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submitCreate();
              }}
            >
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  id="event-name"
                  label="Название"
                  error={fieldErrors.name}
                  className="min-w-0"
                >
                  <input
                    id="event-name"
                    type="text"
                    className={controlClassName}
                    maxLength={255}
                    value={form.name}
                    aria-invalid={fieldErrors.name !== undefined ? true : undefined}
                    onChange={(event) => {
                      updateField('name', event.target.value);
                    }}
                  />
                </FormField>
                <FormField id="event-type" label="Тип" error={fieldErrors.type}>
                  <input
                    id="event-type"
                    type="text"
                    className={controlClassName}
                    maxLength={100}
                    placeholder="Конференция, выставка…"
                    value={form.type}
                    aria-invalid={fieldErrors.type !== undefined ? true : undefined}
                    onChange={(event) => {
                      updateField('type', event.target.value);
                    }}
                  />
                </FormField>
              </div>
              <AddressFields
                idPrefix="event-address"
                label="Место проведения"
                value={form.address}
                errors={fieldErrors}
                onChange={updateAddress}
              />
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="event-start" label="Начало" error={fieldErrors.startAt}>
                  <input
                    id="event-start"
                    type="datetime-local"
                    className={controlClassName}
                    value={form.startAt}
                    aria-invalid={fieldErrors.startAt !== undefined ? true : undefined}
                    onChange={(event) => {
                      updateField('startAt', event.target.value);
                    }}
                  />
                </FormField>
                <FormField id="event-end" label="Окончание" error={fieldErrors.endAt}>
                  <input
                    id="event-end"
                    type="datetime-local"
                    className={controlClassName}
                    value={form.endAt}
                    aria-invalid={fieldErrors.endAt !== undefined ? true : undefined}
                    onChange={(event) => {
                      updateField('endAt', event.target.value);
                    }}
                  />
                </FormField>
              </div>
              <FormField
                id="event-budget"
                label="Бюджет, ₽"
                hint="Например, 150000.00"
                error={fieldErrors.budget}
              >
                <input
                  id="event-budget"
                  type="text"
                  inputMode="decimal"
                  className={controlClassName}
                  value={form.budget}
                  aria-invalid={fieldErrors.budget !== undefined ? true : undefined}
                  onChange={(event) => {
                    updateField('budget', event.target.value);
                  }}
                />
              </FormField>
              <FormField id="event-description" label="Описание" error={fieldErrors.description}>
                <textarea
                  id="event-description"
                  rows={3}
                  maxLength={1000}
                  className={controlClassName}
                  value={form.description}
                  aria-invalid={fieldErrors.description !== undefined ? true : undefined}
                  onChange={(event) => {
                    updateField('description', event.target.value);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Создаём…' : 'Создать'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={createMutation.isPending}
                  onClick={() => {
                    setShowForm(false);
                    setForm(EMPTY_EVENT_FORM);
                    setFieldErrors({});
                    setFormError(null);
                  }}
                >
                  Отмена
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {success !== null ? <AuthAlert variant="success">{success}</AuthAlert> : null}

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
          <CardDescription>Статус и поиск по названию, типу или месту.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <FormField id="events-filter-status" label="Статус">
              <select
                id="events-filter-status"
                className={controlClassName}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все статусы</option>
                {EVENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {formatStatusLabel(status)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="events-filter-q" label="Поиск">
              <input
                id="events-filter-q"
                type="search"
                className={controlClassName}
                placeholder="Название, тип, место"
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
            Загружаем мероприятия…
          </CardContent>
        </Card>
      ) : null}

      {query.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить мероприятия</CardTitle>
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

      {query.isSuccess && events.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          <CalendarDays className="size-6" aria-hidden="true" />
          <p>Мероприятий пока нет. Создайте первое или измените фильтры.</p>
        </div>
      ) : null}

      {events.length > 0 && meta !== undefined ? (
        <>
          <p className="text-sm text-muted-foreground">Найдено: {meta.total}</p>
          <ul className="flex min-w-0 flex-col gap-3">
            {events.map((event) => (
              <li key={event.id} className="min-w-0">
                <Card className="min-w-0">
                  <CardContent className="flex min-w-0 flex-col gap-3 p-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <Link
                          to={`/events/${event.id}`}
                          className="break-words text-base font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          {event.name}
                        </Link>
                        <span className="break-words text-sm text-muted-foreground">
                          {event.type} · {event.location}
                        </span>
                      </div>
                      <Badge variant="secondary">{formatStatusLabel(event.status)}</Badge>
                    </div>
                    <dl className="grid grid-cols-1 gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                      <div className="flex flex-wrap gap-1">
                        <dt>Начало:</dt>
                        <dd className="text-foreground">{formatDateTime(event.startAt)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Окончание:</dt>
                        <dd className="text-foreground">{formatDateTime(event.endAt)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Бюджет:</dt>
                        <dd className="text-foreground">{formatMoney(event.budget)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Остаток:</dt>
                        <dd className="text-foreground">{formatMoney(event.remaining)}</dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          {meta.totalPages > 1 ? (
            <nav
              aria-label="Страницы мероприятий"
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
