import {
  ArrowLeft,
  GitCompareArrows,
  History,
  PackageCheck,
  Plus,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useReopenRequest } from '@/features/approvals/api/approvalQueries';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import {
  useCategoriesQuery,
  useProductsQuery,
  useUnitsQuery,
} from '@/features/catalog/api/catalogQueries';
import { DocumentsPanel } from '@/features/documents/ui/DocumentsPanel';
import { RequestInvitationsPanel } from '@/features/offers/ui/RequestInvitationsPanel';
import { RevisionsPanel } from '@/features/offers/ui/RevisionsPanel';
import { useCreateOrders } from '@/features/orders/api/orderQueries';
import {
  useAddItem,
  useCreateComment,
  useDeleteItem,
  useImportItems,
  useRequestCommand,
  useRequestCommentsQuery,
  useRequestHistoryQuery,
  useRequestQuery,
} from '@/features/requests/api/requestQueries';
import type { CreateItemInput, HistoryEntry } from '@/features/requests/api/requestApi';
import { ApiError } from '@/shared/api/client';
import { formatDateTime, formatMoney } from '@/shared/lib/format';
import { formatStatusLabel } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

const CANCEL_ALLOWED = new Set(['DRAFT', 'NEW', 'COLLECTING', 'REVIEW', 'REWORK', 'APPROVED']);
const ARCHIVE_ALLOWED = new Set(['COMPLETED', 'CANCELLED']);

const HISTORY_ACTION_LABELS: Record<string, string> = {
  create: 'Заявка создана',
  update: 'Заявка изменена',
  delete: 'Черновик удалён',
  'item.added': 'Добавлена позиция',
  'item.updated': 'Позиция изменена',
  'item.deleted': 'Позиция удалена',
  'items.imported': 'Импорт позиций из CSV',
  submit: 'Заявка опубликована',
  claim: 'Заявка взята в работу',
  next_round: 'Начат новый раунд',
  cancel: 'Заявка отменена',
  archive: 'Заявка архивирована',
  'comment.added': 'Добавлен комментарий',
  'review.submitted': 'Смета отправлена на согласование',
  'approval.approved': 'Смета утверждена',
  'approval.rejected': 'Смета отклонена',
  'approval.reopened': 'Смета возвращена на доработку',
  'orders.created': 'Заказы оформлены',
};

interface CsvRowError {
  row?: number;
  column?: string;
  reason?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractCsvErrors(error: ApiError): CsvRowError[] {
  const fields = error.details?.fields;
  if (!Array.isArray(fields)) {
    return [];
  }
  const result: CsvRowError[] = [];
  for (const item of fields) {
    if (!isRecord(item)) {
      continue;
    }
    result.push({
      ...(typeof item.row === 'number' ? { row: item.row } : {}),
      ...(typeof item.column === 'string' ? { column: item.column } : {}),
      ...(typeof item.reason === 'string' ? { reason: item.reason } : {}),
    });
  }
  return result;
}

function extractDuplicateNames(error: ApiError): string[] {
  const matches = error.details?.matches;
  if (!Array.isArray(matches)) {
    return [];
  }
  const names: string[] = [];
  for (const item of matches) {
    if (isRecord(item) && typeof item.name === 'string') {
      names.push(item.name);
    }
  }
  return names;
}

function describeHistoryChanges(entry: HistoryEntry): string {
  const changes: unknown = entry.changes;
  if (!isRecord(changes)) {
    return '';
  }
  const parts: string[] = [];
  if (typeof changes.from === 'string' && typeof changes.to === 'string') {
    parts.push(`${formatStatusLabel(changes.from)} → ${formatStatusLabel(changes.to)}`);
  }
  if (typeof changes.name === 'string') {
    parts.push(changes.name);
  }
  if (typeof changes.quantity === 'string') {
    parts.push(`кол-во ${changes.quantity}`);
  }
  if (typeof changes.count === 'number') {
    parts.push(`позиций: ${changes.count}`);
  }
  if (typeof changes.row === 'number') {
    parts.push(`строка ${changes.row}`);
  }
  if (typeof changes.reason === 'string' && changes.reason.trim() !== '') {
    parts.push(`причина: ${changes.reason}`);
  }
  if (typeof changes.version === 'number') {
    parts.push(`версия ${changes.version}`);
  }
  return parts.join(' · ');
}

export function RequestDetailsPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const requestId = params.id ?? '';

  const query = useRequestQuery(requestId);
  const eventId = query.data?.data.eventId;
  const commentsQuery = useRequestCommentsQuery(requestId, 1);
  const historyQuery = useRequestHistoryQuery(requestId, 1);
  const productsQuery = useProductsQuery({ page: 1, pageSize: 100 });
  const categoriesQuery = useCategoriesQuery({ active: true, page: 1, pageSize: 100 });
  const unitsQuery = useUnitsQuery({ active: true, page: 1, pageSize: 100 });

  const addMutation = useAddItem(requestId);
  const deleteItemMutation = useDeleteItem(requestId);
  const importMutation = useImportItems(requestId);
  const commandMutation = useRequestCommand(requestId);
  const commentMutation = useCreateComment(requestId);
  const reopenMutation = useReopenRequest(requestId, eventId);
  const createOrdersMutation = useCreateOrders(requestId, eventId);

  const [activeTab, setActiveTab] = useState<'comments' | 'history'>('comments');
  const [addMode, setAddMode] = useState<'catalog' | 'manual'>('catalog');
  const [productId, setProductId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualCategoryId, setManualCategoryId] = useState('');
  const [manualUnitId, setManualUnitId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [details, setDetails] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [duplicateCandidate, setDuplicateCandidate] = useState<CreateItemInput | null>(null);
  const [duplicateNames, setDuplicateNames] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvAllowDuplicate, setCsvAllowDuplicate] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvRowErrors, setCsvRowErrors] = useState<CsvRowError[]>([]);
  const [csvInputKey, setCsvInputKey] = useState(0);

  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [showReopen, setShowReopen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenError, setReopenError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

  if (auth.user === null) {
    return null;
  }

  if (query.isPending) {
    return (
      <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          to="/requests"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К списку заявок
        </Link>
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем заявку…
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
          to="/requests"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К списку заявок
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>{notFound ? 'Заявка не найдена' : 'Не удалось загрузить заявку'}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">
              {notFound
                ? 'Возможно, заявка удалена или недоступна вашей учётной записи.'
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
  const canEditItems =
    (isOrganizer && request.status === 'DRAFT') ||
    (!isOrganizer && auth.user.role === 'PURCHASER' && request.status === 'REWORK');
  const canSubmit = isOrganizer && request.status === 'DRAFT';
  const canCancel = isOrganizer && CANCEL_ALLOWED.has(request.status);
  const canArchive = isOrganizer && ARCHIVE_ALLOWED.has(request.status);
  const canReopen = isOrganizer && request.status === 'APPROVED';
  const canCreateOrders = auth.user.role === 'PURCHASER' && request.status === 'APPROVED';

  const products = productsQuery.data?.data ?? [];
  const categories = categoriesQuery.data?.data ?? [];
  const units = unitsQuery.data?.data ?? [];
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]));
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

  const handleAddError = (error: unknown, candidate: CreateItemInput): void => {
    if (error instanceof ApiError && error.code === 'DUPLICATE_ITEM') {
      setDuplicateCandidate(candidate);
      setDuplicateNames(extractDuplicateNames(error));
      setFormError(null);
      return;
    }
    if (error instanceof ApiError && error.status === 400) {
      const fields = getServerFieldErrors(error);
      const first = Object.values(fields)[0];
      if (first !== undefined) {
        setFormError(first);
        return;
      }
    }
    setDuplicateCandidate(null);
    setFormError(errorToMessage(error));
    if (error instanceof ApiError && error.status === 409) {
      void query.refetch();
    }
  };

  const sendAdd = (candidate: CreateItemInput, allowDuplicate: boolean): void => {
    setFormError(null);
    setFormMessage(null);
    addMutation.mutate(allowDuplicate ? { ...candidate, allowDuplicate: true } : candidate, {
      onSuccess: () => {
        setDuplicateCandidate(null);
        setDuplicateNames([]);
        setProductId('');
        setManualName('');
        setQuantity('');
        setDetails('');
        setFormMessage('Позиция добавлена.');
      },
      onError: (error: unknown) => {
        handleAddError(error, candidate);
      },
    });
  };

  const submitAdd = (): void => {
    setFormMessage(null);
    const trimmedQuantity = quantity.trim();
    if (trimmedQuantity === '') {
      setFormError('Укажите количество');
      return;
    }
    const trimmedDetails = details.trim();
    if (addMode === 'catalog') {
      if (productId === '') {
        setFormError('Выберите товар из каталога');
        return;
      }
      sendAdd(
        {
          version: request.version,
          productId,
          quantity: trimmedQuantity,
          ...(trimmedDetails === '' ? {} : { details: trimmedDetails }),
        },
        false,
      );
      return;
    }
    if (manualName.trim() === '' || manualCategoryId === '' || manualUnitId === '') {
      setFormError('Укажите название, категорию и единицу измерения');
      return;
    }
    sendAdd(
      {
        version: request.version,
        name: manualName.trim(),
        categoryId: manualCategoryId,
        unitId: manualUnitId,
        quantity: trimmedQuantity,
        ...(trimmedDetails === '' ? {} : { details: trimmedDetails }),
      },
      false,
    );
  };

  const submitImport = (): void => {
    setCsvError(null);
    setCsvRowErrors([]);
    if (csvFile === null) {
      setCsvError('Выберите CSV-файл');
      return;
    }
    importMutation.mutate(
      { version: request.version, file: csvFile, allowDuplicate: csvAllowDuplicate },
      {
        onSuccess: () => {
          setCsvFile(null);
          setCsvInputKey((value) => value + 1);
          setCsvAllowDuplicate(false);
        },
        onError: (error: unknown) => {
          if (error instanceof ApiError && error.code === 'INVALID_CSV') {
            setCsvRowErrors(extractCsvErrors(error));
            setCsvError(error.message);
          } else {
            setCsvError(errorToMessage(error));
          }
          if (error instanceof ApiError && (error.status === 409 || error.status === 400)) {
            void query.refetch();
          }
        },
      },
    );
  };

  const submitComment = (): void => {
    setCommentError(null);
    const text = commentText.trim();
    if (text === '') {
      setCommentError('Укажите текст комментария');
      return;
    }
    commentMutation.mutate(text, {
      onSuccess: () => {
        setCommentText('');
      },
      onError: (error: unknown) => {
        setCommentError(errorToMessage(error));
      },
    });
  };

  const comments = commentsQuery.data?.data ?? [];
  const commentsMeta = commentsQuery.data?.meta;
  const history = historyQuery.data?.data ?? [];
  const historyMeta = historyQuery.data?.meta;

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex min-w-0 flex-col gap-3">
        <Link
          to="/requests"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />К списку заявок
        </Link>
        <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="break-words text-2xl font-semibold tracking-tight">
              {request.number} · {request.title}
            </h1>
            {isOrganizer ? (
              <Link
                to={`/events/${request.eventId}`}
                className="w-fit text-sm text-primary underline-offset-4 hover:underline"
              >
                Перейти к мероприятию
              </Link>
            ) : null}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <Button
              variant="ghost"
              asChild
              className="h-11 w-full whitespace-normal rounded-lg px-5 text-base font-medium text-action-comparison-foreground bg-action-comparison hover:bg-action-comparison-hover focus-visible:outline-ring sm:h-12 sm:w-auto sm:px-6"
            >
              <Link to={`/requests/${request.id}/comparison`}>
                <GitCompareArrows className="size-5 shrink-0" aria-hidden="true" />
                Сравнение и смета
              </Link>
            </Button>
            {request.revisionNo > 0 || request.status === 'REVIEW' ? (
              <Button
                variant="ghost"
                asChild
                className="h-11 w-full whitespace-normal rounded-lg px-5 text-base font-medium text-action-versions-foreground bg-action-versions hover:bg-action-versions-hover focus-visible:outline-ring sm:h-12 sm:w-auto sm:px-6"
              >
                <Link to={`/requests/${request.id}/review`}>
                  <History className="size-5 shrink-0" aria-hidden="true" />
                  Версии смет
                </Link>
              </Button>
            ) : null}
            <Badge variant="secondary">{formatStatusLabel(request.status)}</Badge>
          </div>
        </header>
      </div>

      {actionError !== null ? <AuthAlert variant="error">{actionError}</AuthAlert> : null}

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Параметры заявки</CardTitle>
          <CardDescription>
            Раунд {request.round} · ревизия смет {request.revisionNo} · версия {request.version}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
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
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Закупщик</dt>
              <dd className="break-all text-xs">{request.purchaserId ?? 'Не назначен'}</dd>
            </div>
          </dl>
          {request.note !== null ? (
            <p className="break-words rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              {request.note}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {canSubmit ? (
              <Button
                type="button"
                disabled={commandMutation.isPending}
                onClick={() => {
                  setActionError(null);
                  commandMutation.mutate(
                    { type: 'submit', version: request.version },
                    {
                      onError: (error: unknown) => {
                        setActionError(errorToMessage(error));
                        void query.refetch();
                      },
                    },
                  );
                }}
              >
                Опубликовать
              </Button>
            ) : null}
            {canCancel ? (
              <Button
                type="button"
                variant="outline"
                disabled={commandMutation.isPending}
                onClick={() => {
                  setShowCancel((value) => !value);
                  setCancelError(null);
                }}
              >
                {showCancel ? 'Скрыть отмену' : 'Отменить заявку'}
              </Button>
            ) : null}
            {canArchive ? (
              <Button
                type="button"
                variant="outline"
                disabled={commandMutation.isPending}
                onClick={() => {
                  setActionError(null);
                  commandMutation.mutate(
                    { type: 'archive', version: request.version },
                    {
                      onError: (error: unknown) => {
                        setActionError(errorToMessage(error));
                        void query.refetch();
                      },
                    },
                  );
                }}
              >
                Архивировать
              </Button>
            ) : null}
            {canReopen ? (
              <Button
                type="button"
                variant="outline"
                disabled={reopenMutation.isPending}
                onClick={() => {
                  setShowReopen((value) => !value);
                  setReopenError(null);
                }}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {showReopen ? 'Скрыть возврат' : 'Вернуть на доработку (Reopen)'}
              </Button>
            ) : null}
            {canCreateOrders ? (
              <Button
                type="button"
                disabled={createOrdersMutation.isPending}
                onClick={() => {
                  setOrdersError(null);
                  setActionError(null);
                  createOrdersMutation.mutate(
                    { version: request.version, revisionNo: request.revisionNo },
                    {
                      onSuccess: () => {
                        void navigate(`/orders?requestId=${request.id}`);
                      },
                      onError: (error: unknown) => {
                        setOrdersError(errorToMessage(error));
                        if (error instanceof ApiError && error.status === 409) {
                          void query.refetch();
                        }
                      },
                    },
                  );
                }}
              >
                <PackageCheck className="size-4" aria-hidden="true" />
                {createOrdersMutation.isPending ? 'Оформляем…' : 'Оформить заказы'}
              </Button>
            ) : null}
          </div>
          {ordersError !== null ? <AuthAlert variant="error">{ordersError}</AuthAlert> : null}
          {showReopen && canReopen ? (
            <form
              className="flex flex-col gap-3 rounded-lg border border-border p-3"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                setReopenError(null);
                if (reopenReason.trim() === '') {
                  setReopenError('Укажите причину возврата');
                  return;
                }
                reopenMutation.mutate(
                  { version: request.version, reason: reopenReason.trim() },
                  {
                    onSuccess: () => {
                      setShowReopen(false);
                      setReopenReason('');
                      setActionError(null);
                    },
                    onError: (error: unknown) => {
                      setReopenError(errorToMessage(error));
                      if (error instanceof ApiError && error.status === 409) {
                        void query.refetch();
                      }
                    },
                  },
                );
              }}
            >
              <FormField
                id="reopen-reason"
                label="Причина возврата"
                error={reopenError ?? undefined}
              >
                <textarea
                  id="reopen-reason"
                  rows={2}
                  maxLength={1000}
                  className={controlClassName}
                  value={reopenReason}
                  onChange={(event) => {
                    setReopenReason(event.target.value);
                    setReopenError(null);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={reopenMutation.isPending}>
                  {reopenMutation.isPending ? 'Возвращаем…' : 'Подтвердить возврат'}
                </Button>
              </div>
            </form>
          ) : null}
          {showCancel && canCancel ? (
            <form
              className="flex flex-col gap-3 rounded-lg border border-border p-3"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                setCancelError(null);
                if (cancelReason.trim() === '') {
                  setCancelError('Укажите причину отмены');
                  return;
                }
                commandMutation.mutate(
                  {
                    type: 'cancel',
                    version: request.version,
                    reason: cancelReason.trim(),
                  },
                  {
                    onSuccess: () => {
                      setShowCancel(false);
                      setCancelReason('');
                    },
                    onError: (error: unknown) => {
                      setCancelError(errorToMessage(error));
                      void query.refetch();
                    },
                  },
                );
              }}
            >
              <FormField id="cancel-reason" label="Причина отмены" error={cancelError ?? undefined}>
                <textarea
                  id="cancel-reason"
                  rows={2}
                  maxLength={1000}
                  className={controlClassName}
                  value={cancelReason}
                  onChange={(event) => {
                    setCancelReason(event.target.value);
                    setCancelError(null);
                  }}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={commandMutation.isPending}>
                  Подтвердить отмену
                </Button>
              </div>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Позиции заявки</CardTitle>
          <CardDescription>Всего позиций: {request.items.length}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {request.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Позиций пока нет.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Название</th>
                    <th className="py-2 pr-3 font-medium">Категория</th>
                    <th className="py-2 pr-3 font-medium">Единица</th>
                    <th className="py-2 pr-3 font-medium">Количество</th>
                    <th className="py-2 pr-3 font-medium">Характеристики</th>
                    {canEditItems ? <th className="py-2 font-medium" /> : null}
                  </tr>
                </thead>
                <tbody>
                  {request.items.map((item) => (
                    <tr key={item.id} className="border-b border-border/60 align-top">
                      <td className="py-2 pr-3">
                        <div className="flex flex-col">
                          <span className="font-medium">{item.name}</span>
                          {item.productId !== null ? (
                            <span className="text-xs text-muted-foreground">Из каталога</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Вручную</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        {categoryNames.get(item.categoryId) ?? item.categoryId}
                      </td>
                      <td className="py-2 pr-3">{unitNames.get(item.unitId) ?? item.unitId}</td>
                      <td className="py-2 pr-3">{item.quantity}</td>
                      <td className="py-2 pr-3">{item.details ?? '—'}</td>
                      {canEditItems ? (
                        <td className="py-2 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={deleteItemMutation.isPending}
                            onClick={() => {
                              setActionError(null);
                              deleteItemMutation.mutate(
                                { itemId: item.id, version: request.version },
                                {
                                  onError: (error: unknown) => {
                                    setActionError(errorToMessage(error));
                                    void query.refetch();
                                  },
                                },
                              );
                            }}
                          >
                            Удалить
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {canEditItems ? (
            <section className="flex flex-col gap-4 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Добавить позицию</h3>
                <div className="flex gap-1 rounded-lg bg-muted p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={addMode === 'catalog' ? 'default' : 'ghost'}
                    onClick={() => {
                      setAddMode('catalog');
                      setFormError(null);
                    }}
                  >
                    Из каталога
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={addMode === 'manual' ? 'default' : 'ghost'}
                    onClick={() => {
                      setAddMode('manual');
                      setFormError(null);
                    }}
                  >
                    Вручную
                  </Button>
                </div>
              </div>

              {formError !== null ? <AuthAlert variant="error">{formError}</AuthAlert> : null}
              {formMessage !== null ? <AuthAlert variant="success">{formMessage}</AuthAlert> : null}
              {duplicateCandidate !== null ? (
                <AuthAlert variant="warning" title="Позиция уже есть в заявке">
                  <p>
                    Совпадение:{' '}
                    {duplicateNames.length > 0 ? duplicateNames.join(', ') : 'такая же позиция'}.
                    Добавить дубль всё равно?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={addMutation.isPending}
                      onClick={() => {
                        sendAdd(duplicateCandidate, true);
                      }}
                    >
                      Добавить всё равно
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDuplicateCandidate(null);
                        setDuplicateNames([]);
                      }}
                    >
                      Отмена
                    </Button>
                  </div>
                </AuthAlert>
              ) : null}

              <form
                className="flex flex-col gap-3"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  submitAdd();
                }}
              >
                {addMode === 'catalog' ? (
                  <FormField id="item-product" label="Товар каталога">
                    <select
                      id="item-product"
                      className={controlClassName}
                      value={productId}
                      onChange={(event) => {
                        setProductId(event.target.value);
                        setFormError(null);
                      }}
                    >
                      <option value="">Выберите товар</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </FormField>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField id="item-name" label="Название">
                      <input
                        id="item-name"
                        type="text"
                        maxLength={255}
                        className={controlClassName}
                        value={manualName}
                        onChange={(event) => {
                          setManualName(event.target.value);
                          setFormError(null);
                        }}
                      />
                    </FormField>
                    <FormField id="item-category" label="Категория">
                      <select
                        id="item-category"
                        className={controlClassName}
                        value={manualCategoryId}
                        onChange={(event) => {
                          setManualCategoryId(event.target.value);
                          setFormError(null);
                        }}
                      >
                        <option value="">Выберите категорию</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField id="item-unit" label="Единица">
                      <select
                        id="item-unit"
                        className={controlClassName}
                        value={manualUnitId}
                        onChange={(event) => {
                          setManualUnitId(event.target.value);
                          setFormError(null);
                        }}
                      >
                        <option value="">Выберите единицу</option>
                        {units.map((unit) => (
                          <option key={unit.id} value={unit.id}>
                            {unit.name} ({unit.code})
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="item-quantity" label="Количество" hint="Например, 50 или 0.125">
                    <input
                      id="item-quantity"
                      type="text"
                      inputMode="decimal"
                      className={controlClassName}
                      value={quantity}
                      onChange={(event) => {
                        setQuantity(event.target.value);
                        setFormError(null);
                      }}
                    />
                  </FormField>
                  <FormField id="item-details" label="Характеристики">
                    <input
                      id="item-details"
                      type="text"
                      maxLength={1000}
                      className={controlClassName}
                      value={details}
                      onChange={(event) => {
                        setDetails(event.target.value);
                        setFormError(null);
                      }}
                    />
                  </FormField>
                </div>
                <div>
                  <Button type="submit" disabled={addMutation.isPending}>
                    <Plus className="size-4" aria-hidden="true" />
                    {addMutation.isPending ? 'Добавляем…' : 'Добавить позицию'}
                  </Button>
                </div>
              </form>
            </section>
          ) : null}

          {canEditItems ? (
            <section className="flex flex-col gap-3 rounded-lg border border-border p-4">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold">Импорт из CSV</h3>
                <p className="text-xs text-muted-foreground">
                  UTF-8 с разделителем «;», заголовок name;category;unitCode;quantity;details. До
                  500 строк и 1 МиБ.
                </p>
              </div>
              {csvError !== null ? <AuthAlert variant="error">{csvError}</AuthAlert> : null}
              {csvRowErrors.length > 0 ? (
                <ul className="flex flex-col gap-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                  {csvRowErrors.map((rowError, index) => (
                    <li key={`${rowError.row ?? 0}-${rowError.column ?? ''}-${index}`}>
                      Строка {rowError.row ?? '—'}, колонка {rowError.column ?? '—'}:{' '}
                      {rowError.reason ?? 'ошибка'}
                    </li>
                  ))}
                </ul>
              ) : null}
              <form
                className="flex flex-col gap-3"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  submitImport();
                }}
              >
                <div className="flex flex-wrap items-end gap-3">
                  <FormField id="csv-file" label="CSV-файл" className="min-w-64 flex-1">
                    <input
                      key={csvInputKey}
                      id="csv-file"
                      type="file"
                      accept=".csv,text/csv"
                      className={controlClassName}
                      onChange={(event) => {
                        setCsvFile(event.target.files?.[0] ?? null);
                        setCsvError(null);
                        setCsvRowErrors([]);
                      }}
                    />
                  </FormField>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={csvAllowDuplicate}
                      onChange={(event) => {
                        setCsvAllowDuplicate(event.target.checked);
                      }}
                    />
                    Разрешить дубли
                  </label>
                  <Button type="submit" disabled={importMutation.isPending}>
                    <Upload className="size-4" aria-hidden="true" />
                    {importMutation.isPending ? 'Импортируем…' : 'Загрузить CSV'}
                  </Button>
                </div>
              </form>
            </section>
          ) : null}
        </CardContent>
      </Card>

      {auth.user.role === 'PURCHASER' ? (
        <RequestInvitationsPanel
          requestId={request.id}
          requestStatus={request.status}
          requestVersion={request.version}
          requestRound={request.round}
          requestDeadline={request.deadline}
        />
      ) : null}

      <RevisionsPanel requestId={request.id} />

      <DocumentsPanel requestId={request.id} requestStatus={request.status} />

      <Card className="min-w-0">
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <Button
              type="button"
              size="sm"
              variant={activeTab === 'comments' ? 'default' : 'ghost'}
              onClick={() => {
                setActiveTab('comments');
              }}
            >
              Комментарии
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeTab === 'history' ? 'default' : 'ghost'}
              onClick={() => {
                setActiveTab('history');
              }}
            >
              История
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {activeTab === 'comments' ? (
            <>
              {commentsQuery.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {errorToMessage(commentsQuery.error)}
                </p>
              ) : null}
              {commentsQuery.isPending ? (
                <p className="text-sm text-muted-foreground">Загружаем комментарии…</p>
              ) : null}
              {commentsQuery.isSuccess && comments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Комментариев пока нет.</p>
              ) : null}
              {comments.length > 0 ? (
                <ul className="flex flex-col gap-3">
                  {comments.map((comment) => (
                    <li key={comment.id} className="rounded-lg border border-border p-3 text-sm">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>{comment.authorId === auth.user?.id ? 'Вы' : comment.authorId}</span>
                        <span>{formatDateTime(comment.createdAt)}</span>
                      </div>
                      <p className="break-words whitespace-pre-wrap">{comment.text}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {commentsMeta !== undefined && commentsMeta.totalPages > 1 ? (
                <p className="text-xs text-muted-foreground">
                  Показаны последние {comments.length} из {commentsMeta.total}.
                </p>
              ) : null}
              <form
                className="flex flex-col gap-3"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  submitComment();
                }}
              >
                {commentError !== null ? (
                  <AuthAlert variant="error">{commentError}</AuthAlert>
                ) : null}
                <FormField id="comment-text" label="Новый комментарий">
                  <textarea
                    id="comment-text"
                    rows={2}
                    maxLength={1000}
                    className={controlClassName}
                    value={commentText}
                    onChange={(event) => {
                      setCommentText(event.target.value);
                      setCommentError(null);
                    }}
                  />
                </FormField>
                <div>
                  <Button type="submit" disabled={commentMutation.isPending}>
                    {commentMutation.isPending ? 'Отправляем…' : 'Отправить комментарий'}
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <>
              {historyQuery.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {errorToMessage(historyQuery.error)}
                </p>
              ) : null}
              {historyQuery.isPending ? (
                <p className="text-sm text-muted-foreground">Загружаем историю…</p>
              ) : null}
              {historyQuery.isSuccess && history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Событий пока нет.</p>
              ) : null}
              {history.length > 0 ? (
                <ol className="flex flex-col gap-2">
                  {history.map((entry) => {
                    const description = describeHistoryChanges(entry);
                    return (
                      <li
                        key={entry.id}
                        className="flex flex-col gap-0.5 rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">
                            {HISTORY_ACTION_LABELS[entry.action] ?? entry.action}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(entry.createdAt)}
                          </span>
                        </div>
                        {description !== '' ? (
                          <span className="break-words text-xs text-muted-foreground">
                            {description}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              ) : null}
              {historyMeta !== undefined && historyMeta.totalPages > 1 ? (
                <p className="text-xs text-muted-foreground">
                  Показаны последние {history.length} из {historyMeta.total} событий.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
