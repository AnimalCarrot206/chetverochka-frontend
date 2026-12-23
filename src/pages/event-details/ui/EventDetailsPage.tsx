import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import {
  useDeleteEvent,
  useEventQuery,
  useEventStatusAction,
  useUpdateEvent,
  type EventStatusAction,
} from '@/features/events/api/eventQueries';
import {
  EVENT_FORM_FIELDS,
  eventToForm,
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

export function EventDetailsPage() {
  const auth = useAuth();
  const params = useParams<{ id: string }>();
  const eventId = params.id ?? '';
  const navigate = useNavigate();

  const query = useEventQuery(eventId);
  const updateMutation = useUpdateEvent(eventId);
  const deleteMutation = useDeleteEvent(eventId);
  const statusMutation = useEventStatusAction(eventId);

  const [form, setForm] = useState<EventFormValues | null>(null);
  const [fieldErrors, setFieldErrors] = useState<EventFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionConflict, setActionConflict] = useState(false);

  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [showDelete, setShowDelete] = useState(false);

  const initializedId = useRef<string | null>(null);
  const event = query.data?.data;

  useEffect(() => {
    if (event !== undefined && initializedId.current !== event.id) {
      initializedId.current = event.id;
      setForm(eventToForm(event));
    }
  }, [event]);

  if (auth.user === null) {
    return null;
  }

  if (query.isPending) {
    return (
      <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to="/events"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К списку мероприятий
        </Link>
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем мероприятие…
          </CardContent>
        </Card>
      </main>
    );
  }

  if (query.isError || event === undefined) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to="/events"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К списку мероприятий
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>
              {notFound ? 'Мероприятие не найдено' : 'Не удалось загрузить мероприятие'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">
              {notFound
                ? 'Возможно, оно удалено или принадлежит другому организатору.'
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

  const refreshEvent = async (): Promise<void> => {
    const result = await query.refetch();
    const fresh = result.data?.data;
    if (fresh !== undefined) {
      setForm(eventToForm(fresh));
      setConflict(false);
      setFormError(null);
      setFieldErrors({});
      setActionConflict(false);
      setActionError(null);
    }
  };

  const runStatus = (action: EventStatusAction, successMessage: string): void => {
    setActionError(null);
    setActionSuccess(null);
    setActionConflict(false);
    statusMutation.mutate(action, {
      onSuccess: () => {
        setActionSuccess(successMessage);
        setShowCancel(false);
        setCancelReason('');
        setCancelError(null);
      },
      onError: (error: unknown) => {
        setActionError(errorToMessage(error));
        if (error instanceof ApiError && error.status === 409) {
          setActionConflict(true);
        }
      },
    });
  };

  const updateField = (field: keyof EventFormValues, value: string): void => {
    if (form === null) {
      return;
    }
    setForm({ ...form, [field]: value });
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setFormError(null);
  };

  const updateAddress = (address: AddressParts): void => {
    if (form === null) {
      return;
    }
    setForm({ ...form, address });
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

  const submitEdit = (): void => {
    if (form === null) {
      return;
    }
    setFormSuccess(null);
    setFormError(null);
    setConflict(false);
    const validation = validateEventForm(form);
    if (validation.body === null) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    updateMutation.mutate(
      { version: event.version, ...validation.body },
      {
        onSuccess: () => {
          setFormSuccess('Изменения сохранены.');
        },
        onError: (error: unknown) => {
          if (
            error instanceof ApiError &&
            error.status === 409 &&
            error.code === 'VERSION_CONFLICT'
          ) {
            setConflict(true);
            return;
          }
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
      },
    );
  };

  const canEdit = event.status === 'PLANNING' || event.status === 'ACTIVE';
  const canCancel = event.status === 'PLANNING' || event.status === 'ACTIVE';
  const isBusy = statusMutation.isPending || deleteMutation.isPending;

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex min-w-0 flex-col gap-2">
        <Link
          to="/events"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К списку мероприятий
        </Link>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">
            {event.name}
          </h1>
          <Badge variant="secondary">{formatStatusLabel(event.status)}</Badge>
          <span className="text-xs text-muted-foreground">версия {event.version}</span>
        </div>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Сведения о мероприятии</CardTitle>
          <CardDescription>Основные параметры и финансовые показатели.</CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-4 text-sm">
          <dl className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[11rem_1fr]">
            <dt className="text-muted-foreground">Тип</dt>
            <dd className="min-w-0 break-words">{event.type}</dd>
            <dt className="text-muted-foreground">Место</dt>
            <dd className="min-w-0 break-words">{event.location}</dd>
            <dt className="text-muted-foreground">Начало</dt>
            <dd>{formatDateTime(event.startAt)}</dd>
            <dt className="text-muted-foreground">Окончание</dt>
            <dd>{formatDateTime(event.endAt)}</dd>
            <dt className="text-muted-foreground">Описание</dt>
            <dd className="min-w-0 whitespace-pre-line break-words">
              {event.description ?? 'не указано'}
            </dd>
          </dl>
          <div className="grid min-w-0 grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0 rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Бюджет</p>
              <p className="break-words font-semibold">{formatMoney(event.budget)}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Обязательства</p>
              <p className="break-words font-semibold">{formatMoney(event.committed)}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Остаток</p>
              <p className="break-words font-semibold">{formatMoney(event.remaining)}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Оплачено</p>
              <p className="break-words font-semibold">{formatMoney(event.paid)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Действия</CardTitle>
          <CardDescription>Переходы статусов и удаление черновика.</CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-4">
          {actionSuccess !== null ? <AuthAlert variant="success">{actionSuccess}</AuthAlert> : null}
          {actionError !== null ? (
            <AuthAlert variant="error" title="Действие не выполнено">
              <p>{actionError}</p>
              {actionConflict ? (
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void refreshEvent()}
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Обновить данные
                  </Button>
                </div>
              ) : null}
            </AuthAlert>
          ) : null}

          <div className="flex min-w-0 flex-wrap gap-2">
            {event.status === 'PLANNING' ? (
              <Button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  runStatus(
                    { type: 'activate', version: event.version },
                    'Мероприятие активировано.',
                  );
                }}
              >
                Активировать
              </Button>
            ) : null}
            {event.status === 'ACTIVE' ? (
              <Button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  runStatus({ type: 'complete', version: event.version }, 'Мероприятие завершено.');
                }}
              >
                Завершить
              </Button>
            ) : null}
            {event.status === 'COMPLETED' || event.status === 'CANCELLED' ? (
              <Button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  runStatus({ type: 'archive', version: event.version }, 'Мероприятие в архиве.');
                }}
              >
                Архивировать
              </Button>
            ) : null}
            {canCancel ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => {
                  setShowCancel((value) => !value);
                  setCancelError(null);
                }}
              >
                Отменить
              </Button>
            ) : null}
            {event.status === 'PLANNING' ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => {
                  setShowDelete((value) => !value);
                  setActionError(null);
                }}
              >
                Удалить
              </Button>
            ) : null}
            {event.status === 'ARCHIVED' ? (
              <p className="text-sm text-muted-foreground">
                Архивное мероприятие доступно только для просмотра.
              </p>
            ) : null}
          </div>

          {showCancel ? (
            <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-background p-3">
              <FormField
                id="event-cancel-reason"
                label="Причина отмены"
                error={cancelError ?? undefined}
              >
                <textarea
                  id="event-cancel-reason"
                  rows={2}
                  maxLength={1000}
                  className={controlClassName}
                  value={cancelReason}
                  aria-invalid={cancelError !== null ? true : undefined}
                  onChange={(changeEvent) => {
                    setCancelReason(changeEvent.target.value);
                    setCancelError(null);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => {
                    const reason = cancelReason.trim();
                    if (reason === '') {
                      setCancelError('Укажите причину отмены');
                      return;
                    }
                    runStatus(
                      { type: 'cancel', version: event.version, reason },
                      'Мероприятие отменено.',
                    );
                  }}
                >
                  Подтвердить отмену
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => {
                    setShowCancel(false);
                    setCancelReason('');
                    setCancelError(null);
                  }}
                >
                  Назад
                </Button>
              </div>
            </div>
          ) : null}

          {showDelete ? (
            <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p>
                Удалить мероприятие? Это возможно только для черновика без заявок. Действие скрывает
                мероприятие из списка.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => {
                    setActionError(null);
                    deleteMutation.mutate(event.version, {
                      onSuccess: () => {
                        void navigate('/events', { replace: true });
                      },
                      onError: (error: unknown) => {
                        setActionError(errorToMessage(error));
                        if (error instanceof ApiError && error.status === 409) {
                          setActionConflict(true);
                        }
                      },
                    });
                  }}
                >
                  {deleteMutation.isPending ? 'Удаляем…' : 'Удалить мероприятие'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => {
                    setShowDelete(false);
                  }}
                >
                  Отмена
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Редактирование</CardTitle>
          <CardDescription>
            {canEdit
              ? 'Изменение параметров мероприятия. Даты указываются в локальном времени.'
              : `Редактирование недоступно в статусе «${formatStatusLabel(event.status)}».`}
          </CardDescription>
        </CardHeader>
        {canEdit && form !== null ? (
          <CardContent className="flex min-w-0 flex-col gap-4">
            {formSuccess !== null ? <AuthAlert variant="success">{formSuccess}</AuthAlert> : null}
            {formError !== null ? <AuthAlert variant="error">{formError}</AuthAlert> : null}
            {conflict ? (
              <AuthAlert variant="warning" title="Данные уже изменены">
                <p>
                  Введённые значения сохранены в форме. Обновите актуальные данные и повторите
                  сохранение.
                </p>
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void refreshEvent()}
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Обновить данные
                  </Button>
                </div>
              </AuthAlert>
            ) : null}
            <form
              className="flex min-w-0 flex-col gap-4"
              noValidate
              onSubmit={(submitEvent) => {
                submitEvent.preventDefault();
                submitEdit();
              }}
            >
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="detail-name" label="Название" error={fieldErrors.name}>
                  <input
                    id="detail-name"
                    type="text"
                    className={controlClassName}
                    maxLength={255}
                    value={form.name}
                    aria-invalid={fieldErrors.name !== undefined ? true : undefined}
                    onChange={(changeEvent) => {
                      updateField('name', changeEvent.target.value);
                    }}
                  />
                </FormField>
                <FormField id="detail-type" label="Тип" error={fieldErrors.type}>
                  <input
                    id="detail-type"
                    type="text"
                    className={controlClassName}
                    maxLength={100}
                    value={form.type}
                    aria-invalid={fieldErrors.type !== undefined ? true : undefined}
                    onChange={(changeEvent) => {
                      updateField('type', changeEvent.target.value);
                    }}
                  />
                </FormField>
              </div>
              <AddressFields
                idPrefix="detail-address"
                label="Место проведения"
                value={form.address}
                errors={fieldErrors}
                onChange={updateAddress}
              />
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="detail-start" label="Начало" error={fieldErrors.startAt}>
                  <input
                    id="detail-start"
                    type="datetime-local"
                    className={controlClassName}
                    value={form.startAt}
                    aria-invalid={fieldErrors.startAt !== undefined ? true : undefined}
                    onChange={(changeEvent) => {
                      updateField('startAt', changeEvent.target.value);
                    }}
                  />
                </FormField>
                <FormField id="detail-end" label="Окончание" error={fieldErrors.endAt}>
                  <input
                    id="detail-end"
                    type="datetime-local"
                    className={controlClassName}
                    value={form.endAt}
                    aria-invalid={fieldErrors.endAt !== undefined ? true : undefined}
                    onChange={(changeEvent) => {
                      updateField('endAt', changeEvent.target.value);
                    }}
                  />
                </FormField>
              </div>
              <FormField
                id="detail-budget"
                label="Бюджет, ₽"
                hint="Например, 150000.00"
                error={fieldErrors.budget}
              >
                <input
                  id="detail-budget"
                  type="text"
                  inputMode="decimal"
                  className={controlClassName}
                  value={form.budget}
                  aria-invalid={fieldErrors.budget !== undefined ? true : undefined}
                  onChange={(changeEvent) => {
                    updateField('budget', changeEvent.target.value);
                  }}
                />
              </FormField>
              <FormField id="detail-description" label="Описание" error={fieldErrors.description}>
                <textarea
                  id="detail-description"
                  rows={3}
                  maxLength={1000}
                  className={controlClassName}
                  value={form.description}
                  aria-invalid={fieldErrors.description !== undefined ? true : undefined}
                  onChange={(changeEvent) => {
                    updateField('description', changeEvent.target.value);
                  }}
                />
              </FormField>
              <div>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Сохраняем…' : 'Сохранить изменения'}
                </Button>
              </div>
            </form>
          </CardContent>
        ) : null}
      </Card>
    </main>
  );
}
