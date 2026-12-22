import { Download, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { saveBlob } from '@/shared/lib/download';
import { formatDateTime } from '@/shared/lib/format';
import {
  DOCUMENT_KINDS,
  formatDocumentKindLabel,
} from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  downloadDocument,
  type DocumentKind,
  type DocumentsParams,
} from '../api/documentApi';
import { useDeleteDocument, useDocumentsQuery, useUploadDocument } from '../api/documentQueries';

const ACCEPT =
  '.pdf,.png,.jpg,.jpeg,.csv,.xlsx,application/pdf,image/png,image/jpeg,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface DocumentsPanelProps {
  requestId: string;
  orderId?: string;
  requestStatus?: string;
}

function formatBytes(size: number): string {
  if (size < 1024) {
    return `${size} Б`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} КБ`;
  }
  return `${(size / (1024 * 1024)).toFixed(2)} МБ`;
}

export function DocumentsPanel({ requestId, orderId, requestStatus }: DocumentsPanelProps) {
  const auth = useAuth();
  const [kindFilter, setKindFilter] = useState('');
  const [uploadKind, setUploadKind] = useState<DocumentKind | ''>('');
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const role = auth.user?.role;
  const isSupportedRole = role === 'ORGANIZER' || role === 'PURCHASER' || role === 'SUPPLIER';
  const isSupplier = role === 'SUPPLIER';
  const missingSupplierOrder = isSupplier && (orderId === undefined || orderId === '');

  const listParams: DocumentsParams = {
    ...(orderId !== undefined && orderId !== '' ? { orderId } : {}),
    ...(kindFilter !== '' ? { kind: kindFilter } : {}),
  };
  const query = useDocumentsQuery(
    requestId,
    listParams,
    isSupportedRole && !missingSupplierOrder,
  );
  const uploadMutation = useUploadDocument(requestId);
  const deleteMutation = useDeleteDocument(requestId);

  if (auth.user === null || !isSupportedRole) {
    return null;
  }

  const documents = query.data?.data ?? [];
  const isArchived = requestStatus === 'ARCHIVED';

  const submitUpload = (): void => {
    setFormError(null);
    setMessage(null);
    if (uploadKind === '') {
      setFormError('Выберите тип документа');
      return;
    }
    if (file === null) {
      setFormError('Выберите файл для загрузки');
      return;
    }
    uploadMutation.mutate(
      {
        file,
        kind: uploadKind,
        ...(orderId !== undefined && orderId !== '' ? { orderId } : {}),
      },
      {
        onSuccess: () => {
          setFile(null);
          setFileInputKey((value) => value + 1);
          setUploadKind('');
          setMessage('Документ загружен.');
        },
        onError: (error: unknown) => {
          setFormError(errorToMessage(error));
        },
      },
    );
  };

  const handleDownload = async (documentId: string, fallbackName: string): Promise<void> => {
    setActionError(null);
    setDownloadingId(documentId);
    try {
      const result = await downloadDocument(documentId);
      saveBlob(result.blob, result.filename ?? fallbackName);
    } catch (error) {
      setActionError(errorToMessage(error));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = (documentId: string): void => {
    setActionError(null);
    setMessage(null);
    deleteMutation.mutate(documentId, {
      onSuccess: () => {
        setMessage('Документ удалён.');
      },
      onError: (error: unknown) => {
        setActionError(errorToMessage(error));
      },
    });
  };

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Документы</CardTitle>
        <CardDescription>
          PDF, PNG, JPEG, CSV и XLSX до 10 МиБ. Файлы доступны участникам заявки, поставщик
          видит только документы своего заказа.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        {missingSupplierOrder ? (
          <p role="alert" className="text-sm text-destructive">
            Не удалось определить заказ для документов поставщика.
          </p>
        ) : null}

        <div className="flex flex-wrap items-end gap-3">
          <FormField id="documents-filter-kind" label="Тип документа" className="min-w-48">
            <select
              id="documents-filter-kind"
              className={controlClassName}
              value={kindFilter}
              onChange={(event) => {
                setKindFilter(event.target.value);
              }}
            >
              <option value="">Все типы</option>
              {DOCUMENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {formatDocumentKindLabel(kind)}
                </option>
              ))}
            </select>
          </FormField>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw
              className={query.isFetching ? 'size-4 animate-spin' : 'size-4'}
              aria-hidden="true"
            />
            Обновить
          </Button>
        </div>

        {message !== null ? (
          <p
            role="status"
            className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm"
          >
            {message}
          </p>
        ) : null}

        {actionError !== null ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm"
          >
            {actionError}
          </p>
        ) : null}

        {query.isPending && !missingSupplierOrder ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем документы…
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

        {query.isSuccess && documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">Документов пока нет.</p>
        ) : null}

        {documents.length > 0 ? (
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Название</th>
                  <th className="py-2 pr-3 font-medium">Тип</th>
                  <th className="py-2 pr-3 font-medium">Размер</th>
                  <th className="py-2 pr-3 font-medium">Загружен</th>
                  <th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => {
                  const isAuthor = doc.authorId === auth.user?.id;
                  return (
                    <tr key={doc.id} className="border-b border-border/60 align-middle">
                      <td className="max-w-72 py-2 pr-3">
                        <span className="block break-words font-medium">{doc.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {isAuthor ? 'Вы' : doc.authorId}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <Badge variant="secondary">{formatDocumentKindLabel(doc.kind)}</Badge>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatBytes(doc.size)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {formatDateTime(doc.createdAt)}
                      </td>
                      <td className="py-2">
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={downloadingId === doc.id}
                            onClick={() => {
                              void handleDownload(doc.id, doc.name);
                            }}
                          >
                            <Download className="size-4" aria-hidden="true" />
                            {downloadingId === doc.id ? 'Скачиваем…' : 'Скачать'}
                          </Button>
                          {isAuthor ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isArchived || deleteMutation.isPending}
                              title={
                                isArchived ? 'Заявка в архиве — удаление недоступно' : undefined
                              }
                              onClick={() => {
                                handleDelete(doc.id);
                              }}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                              Удалить
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        <section className="flex flex-col gap-3 rounded-lg border border-border p-4">
          <h3 className="text-sm font-semibold">Загрузить документ</h3>
          {formError !== null ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm"
            >
              {formError}
            </p>
          ) : null}
          <form
            className="flex flex-col gap-3"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submitUpload();
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="document-upload-kind" label="Тип документа">
                <select
                  id="document-upload-kind"
                  className={controlClassName}
                  value={uploadKind}
                  onChange={(event) => {
                    setUploadKind(event.target.value as DocumentKind | '');
                    setFormError(null);
                  }}
                >
                  <option value="">Выберите тип</option>
                  {DOCUMENT_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {formatDocumentKindLabel(kind)}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="document-upload-file" label="Файл">
                <input
                  key={fileInputKey}
                  id="document-upload-file"
                  type="file"
                  accept={ACCEPT}
                  className={controlClassName}
                  onChange={(event) => {
                    setFile(event.target.files?.[0] ?? null);
                    setFormError(null);
                  }}
                />
              </FormField>
            </div>
            <div>
              <Button type="submit" disabled={uploadMutation.isPending}>
                <Upload className="size-4" aria-hidden="true" />
                {uploadMutation.isPending ? 'Загружаем…' : 'Загрузить'}
              </Button>
            </div>
          </form>
        </section>
      </CardContent>
    </Card>
  );
}
