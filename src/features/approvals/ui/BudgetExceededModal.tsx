import { X } from 'lucide-react';
import type { BudgetExceededDetails } from '@/features/approvals/lib/budgetDetails';
import { formatMoney } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';

interface BudgetExceededModalProps {
  details: BudgetExceededDetails;
  isPending: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function BudgetExceededModal({
  details,
  isPending,
  error,
  onConfirm,
  onCancel,
}: BudgetExceededModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-exceeded-title"
        className="flex w-full max-w-lg min-w-0 flex-col gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground shadow-lg"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id="budget-exceeded-title" className="text-base font-semibold">
              Превышение бюджета
            </h2>
            <p className="break-words text-sm text-muted-foreground">
              Смета №{details.revisionNo} на сумму {formatMoney(details.revisionTotal)} превышает
              действующие лимиты. Для утверждения нужно увеличить бюджет мероприятия и/или лимит
              заявки.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Закрыть"
            disabled={isPending}
            onClick={onCancel}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <dt className="font-medium">Бюджет мероприятия</dt>
            <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-muted-foreground">
                Было: {formatMoney(details.currentEventBudget)}
              </span>
              <span aria-hidden="true">→</span>
              <span
                className={
                  details.eventExceeded ? 'font-semibold text-destructive' : 'font-semibold'
                }
              >
                Станет: {formatMoney(details.requiredEventBudget)}
              </span>
            </dd>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <dt className="font-medium">Лимит заявки</dt>
            <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-muted-foreground">
                Было: {formatMoney(details.currentBudgetLimit)}
              </span>
              <span aria-hidden="true">→</span>
              <span
                className={
                  details.requestExceeded ? 'font-semibold text-destructive' : 'font-semibold'
                }
              >
                Станет: {formatMoney(details.requiredRequestLimit)}
              </span>
            </dd>
          </div>
        </dl>
        {error !== null ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={isPending} onClick={onCancel}>
            Отмена
          </Button>
          <Button type="button" disabled={isPending} onClick={onConfirm}>
            {isPending ? 'Утверждаем…' : 'Подтвердить увеличение'}
          </Button>
        </div>
      </div>
    </div>
  );
}
