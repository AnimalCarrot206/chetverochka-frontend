import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApproveRequest, useRejectRequest } from '@/features/approvals/api/approvalQueries';
import {
  parseBudgetExceededDetails,
  type BudgetExceededDetails,
} from '@/features/approvals/lib/budgetDetails';
import { BudgetExceededModal } from '@/features/approvals/ui/BudgetExceededModal';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useEventQuery } from '@/features/events/api/eventQueries';
import { RevisionsPanel } from '@/features/offers/ui/RevisionsPanel';
import { useRevisionsQuery } from '@/features/offers/api/offerQueries';
import { useRequestQuery } from '@/features/requests/api/requestQueries';
import { ApiError } from '@/shared/api/client';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

export function RequestReviewPage() {
  const auth = useAuth();
  const params = useParams<{ id: string }>();
  const requestId = params.id ?? '';
  const query = useRequestQuery(requestId);
  const eventId = query.data?.data.eventId;
  const revisionsQuery = useRevisionsQuery(requestId);
  const eventQuery = useEventQuery(eventId);
  const approveMutation = useApproveRequest(requestId, eventId);
  const rejectMutation = useRejectRequest(requestId, eventId);

  const [approvalMessage, setApprovalMessage] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [budgetDetails, setBudgetDetails] = useState<BudgetExceededDetails | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  if (auth.user === null) {
    return null;
  }

  if (query.isPending) {
    return (
      <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to={`/requests/${requestId}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К заявке
        </Link>
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем смету…
          </CardContent>
        </Card>
      </main>
    );
  }

  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to={`/requests/${requestId}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К заявке
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>{notFound ? 'Заявка не найдена' : 'Не удалось загрузить заявку'}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">
              {notFound
                ? 'Заявка недоступна вашей учётной записи или удалена.'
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

  const request = query.data.data;
  const isOrganizer = auth.user.role === 'ORGANIZER';
  const revisions = revisionsQuery.data?.data ?? [];
  const currentRevision =
    revisions.find((revision) => revision.number === request.revisionNo) ?? null;
  const event = eventQuery.data?.data;

  const refreshAfterConflict = (): void => {
    void query.refetch();
    void revisionsQuery.refetch();
    void eventQuery.refetch();
  };

  const handleApprove = (confirmed: { newEventBudget: string; newBudgetLimit: string } | null) => {
    setApprovalError(null);
    setApprovalMessage(null);
    setModalError(null);
    if (currentRevision === null) {
      setApprovalError('Актуальная версия сметы ещё не загружена');
      return;
    }
    if (event === undefined) {
      setApprovalError('Не удалось загрузить бюджет мероприятия');
      void eventQuery.refetch();
      return;
    }
    approveMutation.mutate(
      {
        version: request.version,
        revisionNo: currentRevision.number,
        eventVersion: event.version,
        ...(confirmed === null
          ? {}
          : {
              confirmIncrease: true,
              newEventBudget: confirmed.newEventBudget,
              newBudgetLimit: confirmed.newBudgetLimit,
            }),
      },
      {
        onSuccess: () => {
          setBudgetDetails(null);
          setShowReject(false);
          setApprovalMessage('Смета утверждена.');
        },
        onError: (error: unknown) => {
          if (error instanceof ApiError && error.code === 'BUDGET_EXCEEDED') {
            const details = parseBudgetExceededDetails(error);
            if (details !== null) {
              setBudgetDetails(details);
              if (confirmed !== null) {
                setModalError(
                  'Суммы изменились. Проверьте новые значения и подтвердите увеличение ещё раз.',
                );
              }
              return;
            }
          }
          const message = errorToMessage(error);
          if (confirmed !== null) {
            setModalError(message);
          } else {
            setApprovalError(message);
          }
          if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
            refreshAfterConflict();
          }
        },
      },
    );
  };

  const handleReject = (): void => {
    setRejectError(null);
    setApprovalError(null);
    setApprovalMessage(null);
    if (currentRevision === null) {
      setRejectError('Актуальная версия сметы ещё не загружена');
      return;
    }
    if (rejectReason.trim() === '') {
      setRejectError('Укажите причину отклонения');
      return;
    }
    rejectMutation.mutate(
      {
        version: request.version,
        revisionNo: currentRevision.number,
        reason: rejectReason.trim(),
      },
      {
        onSuccess: () => {
          setShowReject(false);
          setRejectReason('');
          setApprovalMessage('Смета отклонена и возвращена на доработку.');
        },
        onError: (error: unknown) => {
          setRejectError(errorToMessage(error));
          if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
            refreshAfterConflict();
          }
        },
      },
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={`/requests/${requestId}`}
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />К заявке
          </Link>
          <Link
            to={`/requests/${requestId}/comparison`}
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Сравнение предложений
          </Link>
        </div>
        <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="break-words text-2xl font-semibold tracking-tight">
              Согласование сметы
            </h1>
            <p className="break-words text-sm text-muted-foreground">
              {request.number} · {request.title}
            </p>
          </div>
          <Badge variant="secondary">{formatStatusLabel(request.status)}</Badge>
        </header>
      </div>

      {approvalMessage !== null ? <AuthAlert variant="success">{approvalMessage}</AuthAlert> : null}
      {approvalError !== null ? <AuthAlert variant="error">{approvalError}</AuthAlert> : null}

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Параметры заявки</CardTitle>
          <CardDescription>
            Раунд {request.round} · актуальная версия сметы №{request.revisionNo}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Срок поставки</dt>
              <dd>{formatDateTime(request.deadline)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Лимит заявки</dt>
              <dd>{formatMoney(request.budgetLimit)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Зарезервировано</dt>
              <dd>{formatMoney(request.committed)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {isOrganizer && request.status === 'REVIEW' ? (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Решение по смете</CardTitle>
            <CardDescription>
              К утверждению: смета №{request.revisionNo}
              {event !== undefined
                ? ` · бюджет мероприятия ${formatMoney(event.budget)} · зарезервировано ${formatMoney(event.committed)}`
                : ''}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {revisionsQuery.isPending ? (
              <p className="text-sm text-muted-foreground">Загружаем смету…</p>
            ) : null}
            {revisionsQuery.isError ? (
              <AuthAlert variant="error">{errorToMessage(revisionsQuery.error)}</AuthAlert>
            ) : null}
            {revisionsQuery.isSuccess && currentRevision === null ? (
              <p role="alert" className="text-sm text-destructive">
                Актуальная версия сметы №{request.revisionNo} не найдена.
              </p>
            ) : null}
            {currentRevision !== null ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium">
                      Смета №{currentRevision.number} · поставщиков:{' '}
                      {currentRevision.snapshot.groups.length}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Позиций:{' '}
                      {currentRevision.snapshot.groups.reduce(
                        (sum, group) => sum + group.lines.length,
                        0,
                      )}
                    </span>
                  </div>
                  <span className="font-semibold">{formatMoney(currentRevision.total)}</span>
                </div>
                {eventQuery.isError ? (
                  <AuthAlert variant="error">
                    <p>Не удалось загрузить бюджет мероприятия.</p>
                    <div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void eventQuery.refetch()}
                      >
                        <RefreshCw className="size-4" aria-hidden="true" />
                        Повторить
                      </Button>
                    </div>
                  </AuthAlert>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={
                      approveMutation.isPending || rejectMutation.isPending || event === undefined
                    }
                    onClick={() => {
                      handleApprove(null);
                    }}
                  >
                    {approveMutation.isPending ? 'Утверждаем…' : 'Утвердить'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={rejectMutation.isPending || approveMutation.isPending}
                    onClick={() => {
                      setShowReject((value) => !value);
                      setRejectError(null);
                    }}
                  >
                    {showReject ? 'Скрыть отклонение' : 'Отклонить'}
                  </Button>
                </div>
                {showReject ? (
                  <form
                    className="flex flex-col gap-3 rounded-lg border border-border p-3"
                    noValidate
                    onSubmit={(submitEvent) => {
                      submitEvent.preventDefault();
                      handleReject();
                    }}
                  >
                    <FormField
                      id="reject-reason"
                      label="Причина отклонения"
                      error={rejectError ?? undefined}
                    >
                      <textarea
                        id="reject-reason"
                        rows={2}
                        maxLength={1000}
                        className={controlClassName}
                        value={rejectReason}
                        onChange={(changeEvent) => {
                          setRejectReason(changeEvent.target.value);
                          setRejectError(null);
                        }}
                      />
                    </FormField>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={rejectMutation.isPending}>
                        {rejectMutation.isPending ? 'Отклоняем…' : 'Подтвердить отклонение'}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <RevisionsPanel requestId={request.id} />

      {budgetDetails !== null ? (
        <BudgetExceededModal
          details={budgetDetails}
          isPending={approveMutation.isPending}
          error={modalError}
          onCancel={() => {
            if (!approveMutation.isPending) {
              setBudgetDetails(null);
              setModalError(null);
            }
          }}
          onConfirm={() => {
            handleApprove({
              newEventBudget: budgetDetails.requiredEventBudget,
              newBudgetLimit: budgetDetails.requiredRequestLimit,
            });
          }}
        />
      ) : null}
    </main>
  );
}
