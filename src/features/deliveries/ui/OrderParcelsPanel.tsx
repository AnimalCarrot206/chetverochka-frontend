import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import type { Parcel } from '@/features/deliveries/api/deliveryApi';
import type { CreateIssueInput } from '@/features/deliveries/api/deliveryApi';
import {
  useAcceptParcel,
  useCreateIssue,
  useOrderParcelsQuery,
  useResolveIssue,
} from '@/features/deliveries/api/deliveryQueries';
import { formatDateTime } from '@/shared/lib/format';
import { ISSUE_KIND_LABELS, formatStatusLabel } from '@/shared/lib/labels';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { ParcelCard } from './ParcelCard';

type IssueKind = CreateIssueInput['kind'];
const ISSUE_KINDS: readonly IssueKind[] = ['SHORTAGE', 'DAMAGED', 'REFUSED'];

function AcceptanceParcelCard({
  parcel,
  canAccept,
  canResolve,
  onRefresh,
}: {
  parcel: Parcel;
  canAccept: boolean;
  canResolve: boolean;
  onRefresh: () => void;
}) {
  const accept = useAcceptParcel();
  const createIssue = useCreateIssue();
  const resolve = useResolveIssue();
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueKind, setIssueKind] = useState<IssueKind>('DAMAGED');
  const [issueComment, setIssueComment] = useState('');
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submitIssue = (): void => {
    const comment = issueComment.trim();
    if (comment === '') {
      setError('Укажите комментарий к проблеме');
      return;
    }
    setError(null);
    createIssue.mutate(
      {
        parcelId: parcel.id,
        orderId: parcel.orderId,
        version: parcel.version,
        kind: issueKind,
        comment,
      },
      {
        onSuccess: () => {
          setShowIssueForm(false);
          setIssueComment('');
          setIssueKind('DAMAGED');
        },
        onError: (mutationError) => {
          setError(errorToMessage(mutationError));
          onRefresh();
        },
      },
    );
  };

  const submitResolution = (issueId: string): void => {
    const resolution = (resolutionDrafts[issueId] ?? '').trim();
    if (resolution === '') {
      setError('Опишите урегулирование проблемы');
      return;
    }
    setError(null);
    resolve.mutate(
      { issueId, version: parcel.version, resolution },
      {
        onSuccess: () => {
          setResolutionDrafts((current) => ({ ...current, [issueId]: '' }));
        },
        onError: (mutationError) => {
          setError(errorToMessage(mutationError));
          onRefresh();
        },
      },
    );
  };

  const hasActions = canAccept && parcel.status === 'DELIVERED';

  return (
    <ParcelCard
      parcel={parcel}
      actions={
        hasActions || parcel.issues.length > 0 ? (
          <div className="flex w-full min-w-0 flex-col gap-3">
            {hasActions ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={accept.isPending}
                  onClick={() => {
                    setError(null);
                    accept.mutate(
                      { parcelId: parcel.id, version: parcel.version, orderId: parcel.orderId },
                      {
                        onError: (mutationError) => {
                          setError(errorToMessage(mutationError));
                          onRefresh();
                        },
                      },
                    );
                  }}
                >
                  {accept.isPending ? 'Принимаем…' : 'Принять посылку'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setError(null);
                    setShowIssueForm((value) => !value);
                  }}
                >
                  {showIssueForm ? 'Скрыть проблему' : 'Зафиксировать проблему'}
                </Button>
              </div>
            ) : null}

            {showIssueForm ? (
              <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3">
                <FormField id={`issue-kind-${parcel.id}`} label="Тип проблемы">
                  <select
                    id={`issue-kind-${parcel.id}`}
                    className={controlClassName}
                    value={issueKind}
                    onChange={(event) => {
                      setIssueKind(event.target.value as IssueKind);
                    }}
                  >
                    {ISSUE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {ISSUE_KIND_LABELS[kind] ?? kind}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField id={`issue-comment-${parcel.id}`} label="Комментарий">
                  <textarea
                    id={`issue-comment-${parcel.id}`}
                    className={controlClassName}
                    rows={3}
                    maxLength={1000}
                    value={issueComment}
                    onChange={(event) => {
                      setIssueComment(event.target.value);
                      setError(null);
                    }}
                  />
                </FormField>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={createIssue.isPending} onClick={submitIssue}>
                    {createIssue.isPending ? 'Сохраняем…' : 'Зарегистрировать проблему'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowIssueForm(false);
                      setError(null);
                    }}
                  >
                    Отмена
                  </Button>
                </div>
              </div>
            ) : null}

            {parcel.issues.length > 0 ? (
              <div className="flex min-w-0 flex-col gap-2">
                <h4 className="text-xs font-medium text-muted-foreground">Проблемы по посылке</h4>
                {parcel.issues.map((issue) => {
                  const resolved = issue.resolvedAt !== null;
                  return (
                    <div
                      key={issue.id}
                      className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3 text-sm"
                    >
                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">
                          {ISSUE_KIND_LABELS[issue.kind] ?? issue.kind}
                        </span>
                        <StatusBadge
                          status={resolved ? 'RESOLVED' : 'OPEN'}
                          label={resolved ? 'Урегулирована' : 'Открыта'}
                        />
                      </div>
                      <p className="break-words">{issue.comment}</p>
                      {resolved ? (
                        <div className="flex min-w-0 flex-col gap-0.5 text-xs text-muted-foreground">
                          <span>Урегулировано {formatDateTime(issue.resolvedAt ?? '')}</span>
                          {issue.resolution !== null ? (
                            <span className="break-words text-foreground">{issue.resolution}</span>
                          ) : null}
                        </div>
                      ) : null}
                      {canResolve && !resolved ? (
                        <div className="flex min-w-0 flex-col gap-2">
                          <FormField id={`resolve-${issue.id}`} label="Описание урегулирования">
                            <textarea
                              id={`resolve-${issue.id}`}
                              className={controlClassName}
                              rows={2}
                              maxLength={1000}
                              value={resolutionDrafts[issue.id] ?? ''}
                              onChange={(event) => {
                                const value = event.target.value;
                                setResolutionDrafts((current) => ({
                                  ...current,
                                  [issue.id]: value,
                                }));
                                setError(null);
                              }}
                            />
                          </FormField>
                          <div>
                            <Button
                              type="button"
                              disabled={resolve.isPending}
                              onClick={() => {
                                submitResolution(issue.id);
                              }}
                            >
                              {resolve.isPending && resolve.variables.issueId === issue.id
                                ? 'Фиксируем…'
                                : 'Урегулировать'}
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {error !== null ? <p role="alert">{error}</p> : null}
          </div>
        ) : undefined
      }
    />
  );
}

export function OrderParcelsPanel({
  orderId,
  canAccept,
  canResolve,
}: {
  orderId: string;
  canAccept: boolean;
  canResolve: boolean;
}) {
  const query = useOrderParcelsQuery(orderId);
  const parcels = query.data?.data ?? [];

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Посылки</CardTitle>
        <CardDescription>
          {canAccept
            ? 'Примите каждую доставленную посылку или зафиксируйте проблему.'
            : canResolve
              ? 'Открытые проблемы по посылкам и фиксация внешнего урегулирования.'
              : `Статусы посылок заказа: ${formatStatusLabel('DELIVERED')} → ${formatStatusLabel('ACCEPTED')}.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        {query.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем посылки…
          </p>
        ) : null}
        {query.isError ? (
          <div className="flex flex-col gap-2 text-sm">
            <p role="alert">{errorToMessage(query.error)}</p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                Повторить
              </Button>
            </div>
          </div>
        ) : null}
        {query.isSuccess && parcels.length === 0 ? (
          <p className="text-sm text-muted-foreground">Посылок пока нет.</p>
        ) : null}
        {parcels.length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {parcels.map((parcel) => (
              <AcceptanceParcelCard
                key={parcel.id}
                parcel={parcel}
                canAccept={canAccept}
                canResolve={canResolve}
                onRefresh={() => {
                  void query.refetch();
                }}
              />
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
