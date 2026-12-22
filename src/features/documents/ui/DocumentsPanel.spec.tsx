import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import type {
  DocumentItem,
  DocumentListResponse,
  DocumentsParams,
  UploadDocumentInput,
} from '@/features/documents/api/documentApi';
import { DocumentsPanel } from './DocumentsPanel';

const documentMocks = vi.hoisted(() => ({
  getDocuments:
    vi.fn<
      (rid: string, params: DocumentsParams, signal?: AbortSignal) => Promise<DocumentListResponse>
    >(),
  uploadDocument: vi.fn<(rid: string, input: UploadDocumentInput) => Promise<unknown>>(),
  downloadDocument: vi.fn(),
  deleteDocument: vi.fn<(id: string) => Promise<undefined>>(),
}));

const downloadMocks = vi.hoisted(() => ({
  saveBlob: vi.fn<(blob: Blob, filename: string) => void>(),
}));

vi.mock('@/features/documents/api/documentApi', () => documentMocks);
vi.mock('@/shared/lib/download', () => downloadMocks);

const organizer: User = {
  id: 'org-1',
  email: 'organizer@example.com',
  fullName: 'Анна Организатор',
  phone: null,
  role: 'ORGANIZER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const supplier: User = { ...organizer, id: 'sup-user-1', role: 'SUPPLIER' };
const courier: User = { ...organizer, id: 'cour-1', role: 'COURIER' };

const ownDocument: DocumentItem = {
  id: 'doc-1',
  requestId: 'req-1',
  orderId: null,
  authorId: 'org-1',
  name: 'Договор поставки.pdf',
  kind: 'CONTRACT',
  mime: 'application/pdf',
  size: 102400,
  createdAt: '2026-12-22T10:00:00.000Z',
};

const otherDocument: DocumentItem = {
  ...ownDocument,
  id: 'doc-2',
  authorId: 'pur-1',
  name: 'Счёт на оплату.pdf',
  kind: 'INVOICE',
};

function renderPanel(
  user: User,
  props: { requestId?: string; orderId?: string; requestStatus?: string } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user,
    role: user.role,
    status: user.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <DocumentsPanel requestId={props.requestId ?? 'req-1'} {...props} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  documentMocks.getDocuments.mockReset();
  documentMocks.uploadDocument.mockReset();
  documentMocks.downloadDocument.mockReset();
  documentMocks.deleteDocument.mockReset();
  downloadMocks.saveBlob.mockReset();
  documentMocks.getDocuments.mockResolvedValue({ data: [ownDocument, otherDocument] });
});

afterEach(() => {
  cleanup();
});

describe('DocumentsPanel', () => {
  it('lists documents, filters by kind and downloads a file', async () => {
    const user = userEvent.setup();
    const blob = new Blob(['pdf']);
    documentMocks.downloadDocument.mockResolvedValue({
      blob,
      filename: 'dogovor.pdf',
      contentType: 'application/pdf',
    });
    renderPanel(organizer);

    expect(await screen.findByText('Договор поставки.pdf')).toBeInTheDocument();
    expect(screen.getByText('Счёт на оплату.pdf')).toBeInTheDocument();
    expect(documentMocks.getDocuments).toHaveBeenCalledWith('req-1', {}, expect.any(AbortSignal));

    await user.selectOptions(
      screen.getByLabelText('Тип документа', { selector: '#documents-filter-kind' }),
      'INVOICE',
    );
    await waitFor(() => {
      expect(documentMocks.getDocuments).toHaveBeenLastCalledWith(
        'req-1',
        { kind: 'INVOICE' },
        expect.any(AbortSignal),
      );
    });

    const downloadButtons = screen.getAllByRole('button', { name: 'Скачать' });
    const firstDownload = downloadButtons[0];
    if (firstDownload === undefined) {
      throw new Error('Кнопка скачивания не найдена');
    }
    await user.click(firstDownload);
    await waitFor(() => {
      expect(documentMocks.downloadDocument).toHaveBeenCalledWith('doc-1');
    });
    expect(downloadMocks.saveBlob).toHaveBeenCalledWith(blob, 'dogovor.pdf');
  });

  it('validates upload form and uploads a document with the selected kind', async () => {
    const user = userEvent.setup();
    documentMocks.uploadDocument.mockResolvedValue({ data: ownDocument });
    renderPanel(organizer);

    await screen.findByText('Договор поставки.pdf');
    await user.click(screen.getByRole('button', { name: 'Загрузить' }));
    expect(screen.getByText('Выберите тип документа')).toBeInTheDocument();
    expect(documentMocks.uploadDocument).not.toHaveBeenCalled();

    await user.selectOptions(
      screen.getByLabelText('Тип документа', { selector: '#document-upload-kind' }),
      'CONTRACT',
    );
    await user.click(screen.getByRole('button', { name: 'Загрузить' }));
    expect(screen.getByText('Выберите файл для загрузки')).toBeInTheDocument();

    const file = new File(['%PDF-1.4'], 'dogovor.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('Файл'), file);
    await user.click(screen.getByRole('button', { name: 'Загрузить' }));

    await waitFor(() => {
      expect(documentMocks.uploadDocument).toHaveBeenCalledWith('req-1', {
        file,
        kind: 'CONTRACT',
      });
    });
    expect(await screen.findByText('Документ загружен.')).toBeInTheDocument();
  });

  it('shows delete only to the author, deletes the document and blocks deletion in archive', async () => {
    const user = userEvent.setup();
    documentMocks.deleteDocument.mockResolvedValue(undefined);
    renderPanel(organizer);

    await screen.findByText('Договор поставки.pdf');
    const deleteButtons = screen.getAllByRole('button', { name: 'Удалить' });
    expect(deleteButtons).toHaveLength(1);
    const deleteButton = deleteButtons[0];
    if (deleteButton === undefined) {
      throw new Error('Кнопка удаления не найдена');
    }
    await user.click(deleteButton);

    await waitFor(() => {
      expect(documentMocks.deleteDocument).toHaveBeenCalledWith('doc-1');
    });
    expect(await screen.findByText('Документ удалён.')).toBeInTheDocument();

    cleanup();
    renderPanel(organizer, { requestStatus: 'ARCHIVED' });
    await screen.findByText('Договор поставки.pdf');
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeDisabled();
  });

  it('passes orderId for supplier documents and uploads with orderId', async () => {
    const user = userEvent.setup();
    documentMocks.uploadDocument.mockResolvedValue({ data: ownDocument });
    renderPanel(supplier, { orderId: 'order-1' });

    await screen.findByText('Договор поставки.pdf');
    expect(documentMocks.getDocuments).toHaveBeenCalledWith(
      'req-1',
      { orderId: 'order-1' },
      expect.any(AbortSignal),
    );

    await user.selectOptions(
      screen.getByLabelText('Тип документа', { selector: '#document-upload-kind' }),
      'INVOICE',
    );
    const file = new File(['pdf'], 'schet.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('Файл'), file);
    await user.click(screen.getByRole('button', { name: 'Загрузить' }));

    await waitFor(() => {
      expect(documentMocks.uploadDocument).toHaveBeenCalledWith('req-1', {
        file,
        kind: 'INVOICE',
        orderId: 'order-1',
      });
    });
  });

  it('shows an error for supplier without orderId and renders nothing for courier', async () => {
    renderPanel(supplier);
    expect(
      await screen.findByText('Не удалось определить заказ для документов поставщика.'),
    ).toBeInTheDocument();
    expect(documentMocks.getDocuments).not.toHaveBeenCalled();

    cleanup();
    const { container } = render(
      <QueryClientProvider
        client={
          new QueryClient({
            defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
          })
        }
      >
        <AuthContext.Provider
          value={{
            user: courier,
            role: courier.role,
            status: courier.status,
            isLoading: false,
            login: vi.fn<AuthContextValue['login']>(),
            logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
            updateUser: vi.fn<AuthContextValue['updateUser']>(),
            refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
          }}
        >
          <DocumentsPanel requestId="req-1" orderId="order-1" />
        </AuthContext.Provider>
      </QueryClientProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
