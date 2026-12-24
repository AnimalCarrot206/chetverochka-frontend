import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useOrderQuery, usePayOrder } from '@/features/orders/api/orderQueries';
import {
  TEST_CARD_CVC,
  TEST_CARD_HOLDER,
  TEST_CARD_NUMBER,
  hasErrors,
  validateTestCard,
  type TestCardErrors,
} from '@/features/payments/lib/testCard';
import { formatMoney } from '@/shared/lib/format';
import { ORDER_STATUS_LABELS, formatStatusLabel } from '@/shared/lib/labels';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // crypto.randomUUID() доступен только в защищённом контексте (HTTPS или localhost).
  // При открытии по http://<IP> генерируем UUID v4 вручную из crypto.getRandomValues().
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

export function OrderPaymentPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const auth = useAuth();
  const orderQuery = useOrderQuery(id);
  const payMutation = usePayOrder(id);

  const [number, setNumber] = useState('');
  const [holder, setHolder] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [cvc, setCvc] = useState('');
  const [errors, setErrors] = useState<TestCardErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      idempotencyKeyRef.current = null;
    };
  }, []);

  if (auth.user === null) {
    return null;
  }

  const order = orderQuery.data?.data;
  const isOrganizer = auth.user.role === 'ORGANIZER';
  const canPay = order?.status === 'AWAITING_PAYMENT' && isOrganizer;

  const fillTestData = (): void => {
    setNumber(TEST_CARD_NUMBER);
    setHolder(TEST_CARD_HOLDER);
    setMonth('12');
    setYear(String(new Date().getFullYear() + 1));
    setCvc(TEST_CARD_CVC);
    setErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (order === undefined || !canPay) {
      setSubmitError('Заказ недоступен для оплаты');
      return;
    }
    const nextErrors = validateTestCard({ number, holder, month, year, cvc });
    if (hasErrors(nextErrors)) {
      setErrors(nextErrors);
      setSubmitError(null);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      idempotencyKeyRef.current ??= newIdempotencyKey();
      await payMutation.mutateAsync({
        version: order.version,
        idempotencyKey: idempotencyKeyRef.current,
      });
      setNumber('');
      setHolder('');
      setMonth('');
      setYear('');
      setCvc('');
      setErrors({});
      idempotencyKeyRef.current = null;
      void navigate(`/orders/${id}`, { replace: true });
    } catch (error) {
      setSubmitError(errorToMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <div>
          <Link
            to={`/orders/${id}`}
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            К заказу
          </Link>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Тестовая оплата заказа</h1>
      </header>

      <div
        role="note"
        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground"
      >
        Учебная оплата. Используйте только тестовую карту. Деньги не списываются
      </div>

      {orderQuery.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем заказ…
          </CardContent>
        </Card>
      ) : null}

      {orderQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заказ</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p role="alert">{errorToMessage(orderQuery.error)}</p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void orderQuery.refetch()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Повторить
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {order !== undefined ? (
        <Card className="min-w-0">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle>Заказ {order.id.slice(0, 8)}</CardTitle>
              <CardDescription>
                {order.total !== undefined
                  ? `К оплате: ${formatMoney(order.total)}`
                  : 'Заказ к оплате'}
              </CardDescription>
            </div>
            <StatusBadge status={order.status} />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!isOrganizer ? (
              <p role="alert" className="text-sm text-destructive">
                Оплачивать заказ может только организатор мероприятия.
              </p>
            ) : null}
            {order.status !== 'AWAITING_PAYMENT' ? (
              <p className="text-sm text-muted-foreground">
                {order.status === 'PAID'
                  ? 'Заказ уже оплачен.'
                  : `Оплата недоступна: ${ORDER_STATUS_LABELS[order.status] ?? formatStatusLabel(order.status)}.`}
              </p>
            ) : null}

            <form
              noValidate
              autoComplete="off"
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                void handleSubmit(event);
              }}
            >
              <FormField id="pay-card-number" label="Номер карты" error={errors.number}>
                <input
                  id="pay-card-number"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  spellCheck={false}
                  className={controlClassName}
                  placeholder="4242 4242 4242 4242"
                  value={number}
                  aria-invalid={errors.number !== undefined}
                  disabled={!canPay || submitting}
                  onChange={(event) => {
                    setNumber(event.target.value);
                  }}
                />
              </FormField>
              <FormField id="pay-card-holder" label="Имя на карте" error={errors.holder}>
                <input
                  id="pay-card-holder"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  className={controlClassName}
                  placeholder="TEST USER"
                  value={holder}
                  aria-invalid={errors.holder !== undefined}
                  disabled={!canPay || submitting}
                  onChange={(event) => {
                    setHolder(event.target.value);
                  }}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="pay-card-month" label="Месяц" error={errors.month}>
                  <input
                    id="pay-card-month"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className={controlClassName}
                    placeholder="12"
                    value={month}
                    aria-invalid={errors.month !== undefined}
                    disabled={!canPay || submitting}
                    onChange={(event) => {
                      setMonth(event.target.value);
                    }}
                  />
                </FormField>
                <FormField id="pay-card-year" label="Год" error={errors.year}>
                  <input
                    id="pay-card-year"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className={controlClassName}
                    placeholder={String(new Date().getFullYear() + 1)}
                    value={year}
                    aria-invalid={errors.year !== undefined}
                    disabled={!canPay || submitting}
                    onChange={(event) => {
                      setYear(event.target.value);
                    }}
                  />
                </FormField>
              </div>
              <FormField id="pay-card-cvc" label="CVC" error={errors.cvc}>
                <input
                  id="pay-card-cvc"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className={controlClassName}
                  placeholder="123"
                  value={cvc}
                  aria-invalid={errors.cvc !== undefined}
                  disabled={!canPay || submitting}
                  onChange={(event) => {
                    setCvc(event.target.value);
                  }}
                />
              </FormField>

              {submitError !== null ? (
                <p role="alert" className="text-sm text-destructive">
                  {submitError}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={!canPay || submitting}>
                  {submitting ? 'Оплачиваем…' : 'Оплатить'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!canPay || submitting}
                  onClick={fillTestData}
                >
                  Заполнить тестовыми данными
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
}
