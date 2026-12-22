import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useUnitsQuery } from '@/features/catalog/api/catalogQueries';
import {
  useDeclineInvitation,
  useInvitationQuery,
  useRespondInvitation,
} from '@/features/offers/api/offerQueries';
import { ApiError } from '@/shared/api/client';
import { dateTimeLocalToIso, toDateTimeLocalValue } from '@/shared/lib/datetime';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const MONEY_PATTERN = /^\d{1,14}(\.\d{1,2})?$/;
const POSITIVE_MONEY_PATTERN = /^(?!0+(\.0{1,2})?$)\d{1,14}(\.\d{1,2})?$/;

function badgeVariant(status: string): 'default' | 'secondary' | 'destructive' {
  if (status === 'ANSWERED') {
    return 'default';
  }
  if (status === 'DECLINED') {
    return 'destructive';
  }
  return 'secondary';
}

export function InvitationDetailsPage() {
  const params = useParams<{ id: string }>();
  const invitationId = params.id ?? '';
  const query = useInvitationQuery(invitationId);
  const unitsQuery = useUnitsQuery({ active: true, page: 1, pageSize: 100 });
  const respondMutation = useRespondInvitation(invitationId);
  const declineMutation = useDeclineInvitation(invitationId);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [delivery, setDelivery] = useState('0.00');
  const [supplyAt, setSupplyAt] = useState('');
  const [terms, setTerms] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [declineError, setDeclineError] = useState<string | null>(null);

  if (query.isPending) {
    return (
      <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to="/invitations"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К приглашениям
        </Link>
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем приглашение…
          </CardContent>
        </Card>
      </main>
    );
  }

  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to="/invitations"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К приглашениям
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>
              {notFound ? 'Приглашение не найдено' : 'Не удалось загрузить приглашение'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">
              {notFound
                ? 'Приглашение недоступно вашей учётной записи или удалено.'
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

  const invitation = query.data.data;
  const units = unitsQuery.data?.data ?? [];
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]));
  const itemNames = new Map(invitation.items.map((item) => [item.id, item.name]));
  const canRespond = invitation.status === 'SENT';
  const isSelected = (itemId: string): boolean => selected[itemId] !== false;

  const handleMutationError = (mutationError: unknown, setter: (value: string) => void): void => {
    if (mutationError instanceof ApiError && mutationError.status === 400) {
      const fields = getServerFieldErrors(mutationError);
      setter(Object.values(fields)[0] ?? errorToMessage(mutationError));
    } else if (mutationError instanceof ApiError && mutationError.code === 'INVITE_EXPIRED') {
      setter('Срок ответа на приглашение истёк');
    } else {
      setter(errorToMessage(mutationError));
    }
    if (
      mutationError instanceof ApiError &&
      (mutationError.status === 409 || mutationError.status === 422)
    ) {
      void query.refetch();
    }
  };

  const submitRespond = (): void => {
    setError(null);
    setMessage(null);
    const chosenItems = invitation.items.filter((item) => isSelected(item.id));
    if (chosenItems.length === 0) {
      setError('Выберите хотя бы одну позицию');
      return;
    }
    const lines: { itemId: string; price: string }[] = [];
    for (const item of chosenItems) {
      const price = (prices[item.id] ?? '').trim().replace(',', '.');
      if (price === '') {
        setError(`Укажите цену для позиции «${item.name}»`);
        return;
      }
      if (!POSITIVE_MONEY_PATTERN.test(price)) {
        setError(
          `Цена для позиции «${item.name}» должна быть больше нуля, не более двух знаков после запятой`,
        );
        return;
      }
      lines.push({ itemId: item.id, price });
    }
    const normalizedDelivery = delivery.trim().replace(',', '.');
    if (!MONEY_PATTERN.test(normalizedDelivery)) {
      setError(
        'Стоимость доставки должна быть неотрицательным числом с двумя знаками после запятой',
      );
      return;
    }
    const supplyIso = dateTimeLocalToIso(supplyAt);
    if (supplyIso === null) {
      setError('Укажите срок готовности');
      return;
    }
    if (new Date(supplyIso).getTime() <= Date.now()) {
      setError('Срок готовности должен быть в будущем');
      return;
    }
    if (new Date(supplyIso).getTime() > new Date(invitation.requestDeadline).getTime()) {
      setError('Срок готовности не может быть позже срока поставки');
      return;
    }
    const trimmedTerms = terms.trim();
    respondMutation.mutate(
      {
        version: invitation.version,
        lines,
        delivery: normalizedDelivery,
        supplyAt: supplyIso,
        ...(trimmedTerms === '' ? {} : { terms: trimmedTerms }),
      },
      {
        onSuccess: () => {
          setMessage('Ответ отправлен. Изменить его после отправки нельзя.');
        },
        onError: (mutationError: unknown) => {
          handleMutationError(mutationError, setError);
        },
      },
    );
  };

  const submitDecline = (): void => {
    setDeclineError(null);
    const reason = declineReason.trim();
    declineMutation.mutate(
      {
        version: invitation.version,
        ...(reason === '' ? {} : { reason }),
      },
      {
        onSuccess: () => {
          setDeclineOpen(false);
          setDeclineReason('');
        },
        onError: (mutationError: unknown) => {
          handleMutationError(mutationError, setDeclineError);
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex min-w-0 flex-col gap-3">
        <Link
          to="/invitations"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К приглашениям
        </Link>
        <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="break-words text-2xl font-semibold tracking-tight">
              {invitation.requestTitle}
            </h1>
            <p className="text-sm text-muted-foreground">
              Приглашение · раунд {invitation.round} · версия {invitation.version}
            </p>
          </div>
          <Badge variant={badgeVariant(invitation.status)}>
            {formatStatusLabel(invitation.status)}
          </Badge>
        </header>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Условия запроса</CardTitle>
          <CardDescription>
            Вам доступны только позиции заявки и ваши собственные цены.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Срок ответа</dt>
              <dd>{formatDateTime(invitation.expiresAt)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Срок поставки заявки</dt>
              <dd>{formatDateTime(invitation.requestDeadline)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Позиций</dt>
              <dd>{invitation.items.length}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Позиции заявки</CardTitle>
          <CardDescription>
            Отметьте позиции, по которым хотите дать предложение. Цена указывается за единицу на всё
            количество.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {canRespond ? (
            <>
              {error !== null ? <AuthAlert variant="error">{error}</AuthAlert> : null}
              {message !== null ? <AuthAlert variant="success">{message}</AuthAlert> : null}
            </>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  {canRespond ? <th className="w-8 py-2 pr-2 font-medium" /> : null}
                  <th className="py-2 pr-3 font-medium">Позиция</th>
                  <th className="py-2 pr-3 font-medium">Количество</th>
                  <th className="py-2 pr-3 font-medium">Характеристики</th>
                  {canRespond ? (
                    <th className="py-2 font-medium">Цена за ед., ₽</th>
                  ) : (
                    <th className="py-2 font-medium">Ваша цена</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {invitation.items.map((item) => {
                  const ownOffer = invitation.offers.find((offer) => offer.itemId === item.id);
                  return (
                    <tr key={item.id} className="border-b border-border/60 align-top">
                      {canRespond ? (
                        <td className="py-2 pr-2">
                          <input
                            type="checkbox"
                            aria-label={`Включить позицию ${item.name}`}
                            checked={isSelected(item.id)}
                            onChange={(event) => {
                              setSelected((current) => ({
                                ...current,
                                [item.id]: event.target.checked,
                              }));
                              setError(null);
                            }}
                          />
                        </td>
                      ) : null}
                      <td className="py-2 pr-3 font-medium">{item.name}</td>
                      <td className="py-2 pr-3">
                        {item.quantity}{' '}
                        <span className="text-xs text-muted-foreground">
                          {unitNames.get(item.unitId) ?? ''}
                        </span>
                      </td>
                      <td className="py-2 pr-3">{item.details ?? '—'}</td>
                      <td className="py-2">
                        {canRespond ? (
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Цена для позиции ${item.name}`}
                            placeholder="0.00"
                            disabled={!isSelected(item.id)}
                            className={`${controlClassName} min-w-28`}
                            value={prices[item.id] ?? ''}
                            onChange={(event) => {
                              const value = event.target.value;
                              setPrices((current) => ({ ...current, [item.id]: value }));
                              setError(null);
                            }}
                          />
                        ) : ownOffer !== undefined ? (
                          <span>{formatMoney(ownOffer.price)}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {canRespond ? (
            <form
              className="flex flex-col gap-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submitRespond();
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField
                  id="invitation-delivery"
                  label="Стоимость доставки на всё предложение"
                  hint="Применяется один раз при выборе хотя бы одной позиции"
                >
                  <input
                    id="invitation-delivery"
                    type="text"
                    inputMode="decimal"
                    className={controlClassName}
                    value={delivery}
                    onChange={(event) => {
                      setDelivery(event.target.value);
                      setError(null);
                    }}
                  />
                </FormField>
                <FormField
                  id="invitation-supply-at"
                  label="Срок готовности"
                  hint={`Не позже ${formatDateTime(invitation.requestDeadline)}`}
                >
                  <input
                    id="invitation-supply-at"
                    type="datetime-local"
                    className={controlClassName}
                    max={toDateTimeLocalValue(invitation.requestDeadline)}
                    value={supplyAt}
                    onChange={(event) => {
                      setSupplyAt(event.target.value);
                      setError(null);
                    }}
                  />
                </FormField>
              </div>
              <FormField id="invitation-terms" label="Условия предложения">
                <textarea
                  id="invitation-terms"
                  rows={3}
                  maxLength={1000}
                  className={controlClassName}
                  value={terms}
                  onChange={(event) => {
                    setTerms(event.target.value);
                    setError(null);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={respondMutation.isPending}>
                  {respondMutation.isPending ? 'Отправляем…' : 'Отправить предложение'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={declineMutation.isPending}
                  onClick={() => {
                    setDeclineOpen((value) => !value);
                    setDeclineError(null);
                  }}
                >
                  {declineOpen ? 'Скрыть отказ' : 'Отказаться от участия'}
                </Button>
              </div>
              {declineOpen ? (
                <section className="flex flex-col gap-3 rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">
                    Отказ окончательный: после него подать ответ по этому приглашению будет нельзя.
                  </p>
                  {declineError !== null ? (
                    <AuthAlert variant="error">{declineError}</AuthAlert>
                  ) : null}
                  <FormField id="invitation-decline-reason" label="Причина отказа (необязательно)">
                    <textarea
                      id="invitation-decline-reason"
                      rows={2}
                      maxLength={1000}
                      className={controlClassName}
                      value={declineReason}
                      onChange={(event) => {
                        setDeclineReason(event.target.value);
                        setDeclineError(null);
                      }}
                    />
                  </FormField>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={declineMutation.isPending}
                      onClick={submitDecline}
                    >
                      {declineMutation.isPending ? 'Отправляем…' : 'Подтвердить отказ'}
                    </Button>
                  </div>
                </section>
              ) : null}
            </form>
          ) : (
            <>
              {invitation.status === 'ANSWERED' ? (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>Доставка: {formatMoney(invitation.delivery)}</span>
                    <span>
                      Готовность:{' '}
                      {invitation.supplyAt !== null ? formatDateTime(invitation.supplyAt) : '—'}
                    </span>
                  </div>
                  {invitation.terms !== null && invitation.terms.trim() !== '' ? (
                    <p className="break-words">Условия: {invitation.terms}</p>
                  ) : null}
                  {invitation.offers.length > 0 ? (
                    <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                      {invitation.offers.map((offer) => (
                        <li key={offer.id}>
                          {itemNames.get(offer.itemId) ?? offer.itemId}: {formatMoney(offer.price)}{' '}
                          за ед.
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
              {invitation.status === 'DECLINED' ? (
                <p className="text-sm text-muted-foreground">Вы отказались от участия.</p>
              ) : null}
              {invitation.status === 'EXPIRED' ? (
                <p className="text-sm text-muted-foreground">Срок ответа на приглашение истёк.</p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
