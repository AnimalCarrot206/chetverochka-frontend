import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { DECISION_KIND_LABELS } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { cn } from '@/shared/lib/cn';
import type { Revision, Snapshot } from '../api/offerApi';
import { useRevisionQuery, useRevisionsQuery } from '../api/offerQueries';

interface RevisionsPanelProps {
  requestId: string;
}

function SnapshotDetails({ snapshot }: { snapshot: Snapshot }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">Раунд</dt>
          <dd>{snapshot.round}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">Срок поставки</dt>
          <dd>{formatDateTime(snapshot.deadline)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">Лимит заявки</dt>
          <dd>{formatMoney(snapshot.budgetLimit)}</dd>
        </div>
      </dl>
      {snapshot.groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">В снимке нет выбранных поставщиков.</p>
      ) : (
        snapshot.groups.map((group) => (
          <section
            key={group.supplierId}
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-0.5">
                <h4 className="break-words text-sm font-semibold">{group.supplierName}</h4>
                <span className="break-words text-xs text-muted-foreground">
                  Забор: {group.pickup}
                </span>
              </div>
              <Badge variant="secondary">{formatMoney(group.total)}</Badge>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>Доставка: {formatMoney(group.delivery)}</span>
              <span>
                Готовность: {group.supplyAt !== null ? formatDateTime(group.supplyAt) : '—'}
              </span>
            </div>
            {group.terms !== null && group.terms.trim() !== '' ? (
              <p className="break-words rounded-md bg-muted/40 px-2 py-1 text-xs">
                Условия: {group.terms}
              </p>
            ) : null}
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-1.5 pr-3 font-medium">Позиция</th>
                    <th className="py-1.5 pr-3 font-medium">Количество</th>
                    <th className="py-1.5 pr-3 font-medium">Цена за ед.</th>
                    <th className="py-1.5 font-medium">Сумма</th>
                  </tr>
                </thead>
                <tbody>
                  {group.lines.map((line) => (
                    <tr key={line.offerId} className="border-b border-border/60 align-top">
                      <td className="py-1.5 pr-3">
                        <div className="flex flex-col">
                          <span className="font-medium">{line.name}</span>
                          {line.details !== null && line.details.trim() !== '' ? (
                            <span className="text-xs text-muted-foreground">{line.details}</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-1.5 pr-3">
                        {line.quantity} {line.unitCode}
                      </td>
                      <td className="py-1.5 pr-3">{formatMoney(line.price)}</td>
                      <td className="py-1.5">{formatMoney(line.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
        <span className="font-medium">Итого по смете</span>
        <span className="font-semibold">{formatMoney(snapshot.total)}</span>
      </div>
    </div>
  );
}

function RevisionDetail({ revision }: { revision: Revision }) {
  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-lg border border-border p-4">
      <header className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Смета №{revision.number}</h3>
          <Badge>{formatMoney(revision.total)}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Создана {formatDateTime(revision.createdAt)} · автор {revision.authorId}
        </p>
      </header>
      {revision.decisions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Решения
          </h4>
          <ul className="flex flex-col gap-1 text-sm">
            {revision.decisions.map((decision) => (
              <li
                key={`${decision.kind}-${decision.createdAt}`}
                className="rounded-md border border-border px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    {DECISION_KIND_LABELS[decision.kind] ?? decision.kind}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(decision.createdAt)}
                  </span>
                </div>
                {decision.reason !== null && decision.reason.trim() !== '' ? (
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    {decision.reason}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <SnapshotDetails snapshot={revision.snapshot} />
    </article>
  );
}

export function RevisionsPanel({ requestId }: RevisionsPanelProps) {
  const revisionsQuery = useRevisionsQuery(requestId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const revisions = revisionsQuery.data?.data ?? [];
  const activeId = selectedId ?? revisions[0]?.id ?? null;
  const revisionQuery = useRevisionQuery(requestId, activeId ?? undefined);
  const activeRevision =
    revisionQuery.data?.data ?? revisions.find((revision) => revision.id === activeId);

  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Версии смет</CardTitle>
          <CardDescription>
            История снимков сметы. Версии не изменяются; проверка и заказы используют конкретную
            версию.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={revisionsQuery.isFetching}
          onClick={() => void revisionsQuery.refetch()}
        >
          <RefreshCw
            className={revisionsQuery.isFetching ? 'size-4 animate-spin' : 'size-4'}
            aria-hidden="true"
          />
          Обновить
        </Button>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        {revisionsQuery.isError ? (
          <AuthAlert variant="error">{errorToMessage(revisionsQuery.error)}</AuthAlert>
        ) : null}
        {revisionsQuery.isPending ? (
          <p className="text-sm text-muted-foreground">Загружаем версии смет…</p>
        ) : null}
        {revisionsQuery.isSuccess && revisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Сметы ещё не отправлялись на согласование.
          </p>
        ) : null}
        {revisions.length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
            <nav aria-label="Список версий смет" className="flex min-w-0 flex-col gap-2">
              {revisions.map((revision) => {
                const selected = revision.id === activeId;
                return (
                  <button
                    key={revision.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedId(revision.id);
                    }}
                    className={cn(
                      'flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                      selected ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/40',
                    )}
                  >
                    <span className="font-medium">Смета №{revision.number}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatMoney(revision.total)} · {formatDateTime(revision.createdAt)}
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="min-w-0">
              {revisionQuery.isError && activeRevision === undefined ? (
                <AuthAlert variant="error">{errorToMessage(revisionQuery.error)}</AuthAlert>
              ) : activeRevision !== undefined ? (
                <RevisionDetail revision={activeRevision} />
              ) : (
                <p className="text-sm text-muted-foreground">Загружаем версию сметы…</p>
              )}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
