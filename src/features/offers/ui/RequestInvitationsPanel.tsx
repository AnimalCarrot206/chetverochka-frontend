import { RefreshCw, Send } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useSuppliersQuery } from '@/features/suppliers/api/supplierQueries';
import { ApiError } from '@/shared/api/client';
import { dateTimeLocalToIso, toDateTimeLocalValue } from '@/shared/lib/datetime';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import type { Invitation } from '../api/offerApi';
import { useCreateInvitations, useRequestInvitationsQuery } from '../api/offerQueries';

interface RequestInvitationsPanelProps {
  requestId: string;
  requestStatus: string;
  requestVersion: number;
  requestRound: number;
  requestDeadline: string;
}

function defaultExpiresAt(deadline: string): string {
  const deadlineTime = new Date(deadline).getTime();
  const candidate = Math.min(Date.now() + 3 * 86_400_000, deadlineTime - 60_000);
  return toDateTimeLocalValue(new Date(candidate).toISOString());
}

function invitationBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' {
  if (status === 'ANSWERED') {
    return 'default';
  }
  if (status === 'DECLINED') {
    return 'destructive';
  }
  return 'secondary';
}

export function RequestInvitationsPanel({
  requestId,
  requestStatus,
  requestVersion,
  requestRound,
  requestDeadline,
}: RequestInvitationsPanelProps) {
  const invitationsQuery = useRequestInvitationsQuery(requestId);
  const suppliersQuery = useSuppliersQuery({ page: 1, pageSize: 100 });
  const createMutation = useCreateInvitations(requestId);

  const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState(() => defaultExpiresAt(requestDeadline));
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [roundFilter, setRoundFilter] = useState<string>('all');

  const canInvite = requestStatus === 'COLLECTING' || requestStatus === 'REWORK';
  const invitations = useMemo(() => invitationsQuery.data?.data ?? [], [invitationsQuery.data]);
  const suppliers = useMemo(() => suppliersQuery.data?.data ?? [], [suppliersQuery.data]);
  const supplierNames = useMemo(
    () => new Map(suppliers.map((supplier) => [supplier.id, supplier.name])),
    [suppliers],
  );
  const invitedThisRound = useMemo(
    () =>
      new Set(
        invitations
          .filter((invitation) => invitation.round === requestRound)
          .map((invitation) => invitation.supplierId),
      ),
    [invitations, requestRound],
  );
  const rounds = useMemo(() => {
    const values = [...new Set(invitations.map((invitation) => invitation.round))].sort(
      (a, b) => b - a,
    );
    return values.filter((round) => roundFilter === 'all' || String(round) === roundFilter);
  }, [invitations, roundFilter]);

  const toggleSupplier = (supplierId: string): void => {
    setError(null);
    setMessage(null);
    setSelectedSuppliers((current) =>
      current.includes(supplierId)
        ? current.filter((id) => id !== supplierId)
        : [...current, supplierId],
    );
  };

  const submitInvitations = (): void => {
    setError(null);
    setMessage(null);
    if (selectedSuppliers.length === 0) {
      setError('Выберите хотя бы одного активного поставщика');
      return;
    }
    const iso = dateTimeLocalToIso(expiresAt);
    if (iso === null) {
      setError('Укажите срок ответа');
      return;
    }
    if (new Date(iso).getTime() <= Date.now()) {
      setError('Срок ответа должен быть в будущем');
      return;
    }
    if (new Date(iso).getTime() > new Date(requestDeadline).getTime()) {
      setError('Срок ответа не может быть позже срока поставки');
      return;
    }
    createMutation.mutate(
      { version: requestVersion, supplierIds: selectedSuppliers, expiresAt: iso },
      {
        onSuccess: (response) => {
          setSelectedSuppliers([]);
          setMessage(
            `Приглашения отправлены: ${response.data.invitations.length}. Версия заявки ${response.data.requestVersion}.`,
          );
          setExpiresAt(defaultExpiresAt(requestDeadline));
        },
        onError: (mutationError: unknown) => {
          if (mutationError instanceof ApiError && mutationError.status === 400) {
            const fields = getServerFieldErrors(mutationError);
            setError(Object.values(fields)[0] ?? errorToMessage(mutationError));
          } else {
            setError(errorToMessage(mutationError));
          }
          if (mutationError instanceof ApiError && mutationError.status === 409) {
            void invitationsQuery.refetch();
          }
        },
      },
    );
  };

  const renderInvitation = (invitation: Invitation): ReactNode => {
    const itemNames = new Map(invitation.items.map((item) => [item.id, item.name]));
    return (
      <article
        key={invitation.id}
        className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3 text-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">
            {supplierNames.get(invitation.supplierId) ?? invitation.supplierId}
          </span>
          <Badge variant={invitationBadgeVariant(invitation.status)}>
            {formatStatusLabel(invitation.status)}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>Срок ответа: {formatDateTime(invitation.expiresAt)}</span>
          <span>Позиций в заявке: {invitation.items.length}</span>
          <span>Версия приглашения: {invitation.version}</span>
        </div>
        {invitation.status === 'ANSWERED' ? (
          <div className="flex flex-col gap-1 rounded-md bg-muted/40 p-2 text-xs">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>Доставка: {formatMoney(invitation.delivery)}</span>
              <span>
                Готовность:{' '}
                {invitation.supplyAt !== null ? formatDateTime(invitation.supplyAt) : '—'}
              </span>
            </div>
            {invitation.terms !== null && invitation.terms.trim() !== '' ? (
              <span className="break-words">Условия: {invitation.terms}</span>
            ) : null}
            {invitation.offers.length > 0 ? (
              <ul className="flex flex-col gap-0.5">
                {invitation.offers.map((offer) => (
                  <li key={offer.id}>
                    {itemNames.get(offer.itemId) ?? offer.itemId}: {formatMoney(offer.price)} за ед.
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-muted-foreground">Позиции не выбраны.</span>
            )}
          </div>
        ) : null}
        {invitation.status === 'DECLINED' ? (
          <p className="text-xs text-muted-foreground">Поставщик отказался от участия.</p>
        ) : null}
        {invitation.status === 'SENT' ? (
          <p className="text-xs text-muted-foreground">Ожидаем ответ поставщика.</p>
        ) : null}
        {invitation.status === 'EXPIRED' ? (
          <p className="text-xs text-muted-foreground">Срок ответа истёк.</p>
        ) : null}
      </article>
    );
  };

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Приглашения поставщиков</CardTitle>
        <CardDescription>
          Активные поставщики получают приглашение на всю заявку; в одном раунде поставщика можно
          пригласить один раз. Ответы и цены конкурентов поставщикам не видны.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {canInvite ? (
          <form
            className="flex flex-col gap-3 rounded-lg border border-border p-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submitInvitations();
            }}
          >
            {requestStatus === 'REWORK' ? (
              <p className="text-xs text-muted-foreground">
                Первая рассылка в раунде {requestRound} вернёт заявку в статус «Сбор предложений».
              </p>
            ) : null}
            {error !== null ? <AuthAlert variant="error">{error}</AuthAlert> : null}
            {message !== null ? <AuthAlert variant="success">{message}</AuthAlert> : null}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Активные поставщики</span>
              {suppliersQuery.isPending ? (
                <p className="text-xs text-muted-foreground">Загружаем поставщиков…</p>
              ) : null}
              {suppliersQuery.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {errorToMessage(suppliersQuery.error)}
                </p>
              ) : null}
              {suppliersQuery.isSuccess && suppliers.length === 0 ? (
                <p className="text-xs text-muted-foreground">Активных поставщиков пока нет.</p>
              ) : null}
              {suppliers.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {suppliers.map((supplier) => {
                    const already = invitedThisRound.has(supplier.id);
                    const checked = selectedSuppliers.includes(supplier.id);
                    return (
                      <label
                        key={supplier.id}
                        className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={already}
                          onChange={() => {
                            toggleSupplier(supplier.id);
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate">{supplier.name}</span>
                        {already ? (
                          <span className="text-xs text-muted-foreground">Уже приглашён</span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              ) : null}
            </div>
            <FormField
              id="invitations-expires-at"
              label="Срок ответа"
              hint={`Не позже срока поставки: ${formatDateTime(requestDeadline)}`}
            >
              <input
                id="invitations-expires-at"
                type="datetime-local"
                className={controlClassName}
                value={expiresAt}
                max={toDateTimeLocalValue(requestDeadline)}
                onChange={(event) => {
                  setExpiresAt(event.target.value);
                  setError(null);
                }}
              />
            </FormField>
            <div>
              <Button type="submit" disabled={createMutation.isPending}>
                <Send className="size-4" aria-hidden="true" />
                {createMutation.isPending ? 'Отправляем…' : 'Отправить приглашения'}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            Приглашения доступны в статусах «Сбор предложений» и «На доработке».
          </p>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Разосланные приглашения и ответы</h3>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-muted-foreground" htmlFor="invitations-round-filter">
                Раунд
              </label>
              <select
                id="invitations-round-filter"
                className={`${controlClassName} w-auto`}
                value={roundFilter}
                onChange={(event) => {
                  setRoundFilter(event.target.value);
                }}
              >
                <option value="all">Все раунды</option>
                {[...new Set(invitations.map((invitation) => invitation.round))]
                  .sort((a, b) => b - a)
                  .map((round) => (
                    <option key={round} value={String(round)}>
                      Раунд {round}
                    </option>
                  ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={invitationsQuery.isFetching}
                onClick={() => void invitationsQuery.refetch()}
              >
                <RefreshCw
                  className={invitationsQuery.isFetching ? 'size-4 animate-spin' : 'size-4'}
                  aria-hidden="true"
                />
                Обновить
              </Button>
            </div>
          </div>
          {invitationsQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {errorToMessage(invitationsQuery.error)}
            </p>
          ) : null}
          {invitationsQuery.isPending ? (
            <p className="text-sm text-muted-foreground">Загружаем приглашения…</p>
          ) : null}
          {invitationsQuery.isSuccess && invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Приглашений пока нет.</p>
          ) : null}
          {rounds.map((round) => (
            <section key={round} className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Раунд {round}
              </h4>
              <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                {invitations
                  .filter((invitation) => invitation.round === round)
                  .map(renderInvitation)}
              </div>
            </section>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
