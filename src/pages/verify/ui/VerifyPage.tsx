import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { resendVerification, verifyEmail } from '@/features/auth/api/authApi';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { AuthLayout } from '@/features/auth/ui/AuthLayout';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

type VerifyState =
  | { kind: 'loading' }
  | { kind: 'success'; status: 'ACTIVE' | 'PENDING' }
  | { kind: 'error'; message: string };

function readHashToken(): string | null {
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  if (rawHash === '') {
    return null;
  }
  const token = new URLSearchParams(rawHash).get('token');
  return token !== null && token.trim() !== '' ? token : null;
}

function clearHash(): void {
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
}

export function VerifyPage() {
  const processedRef = useRef(false);
  const [token] = useState<string | null>(() => readHashToken());
  const [state, setState] = useState<VerifyState>(() =>
    token === null
      ? { kind: 'error', message: 'Ссылка не содержит токен подтверждения.' }
      : { kind: 'loading' },
  );
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (processedRef.current) {
      return;
    }
    processedRef.current = true;
    if (token === null) {
      return;
    }
    clearHash();
    void verifyEmail(token)
      .then((response) => {
        setState({ kind: 'success', status: response.data.status });
      })
      .catch((error: unknown) => {
        setState({ kind: 'error', message: errorToMessage(error) });
      });
  }, [token]);

  const handleResend = async (): Promise<void> => {
    setResendMessage(null);
    setResendError(null);
    const normalized = email.trim();
    if (normalized === '' || !normalized.includes('@')) {
      setEmailError('Укажите корректный адрес электронной почты');
      return;
    }
    setEmailError(undefined);
    setResending(true);
    try {
      await resendVerification(normalized);
      setResendMessage('Если адрес зарегистрирован, письмо отправлено повторно.');
    } catch (error: unknown) {
      const fieldErrors = getServerFieldErrors(error);
      if (fieldErrors.email !== undefined) {
        setEmailError(fieldErrors.email);
      } else {
        setResendError(errorToMessage(error));
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Подтверждение почты</CardTitle>
          <CardDescription>Проверяем ссылку из письма.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {state.kind === 'loading' ? (
            <p role="status" className="text-sm text-muted-foreground">
              Подтверждаем почту…
            </p>
          ) : null}

          {state.kind === 'success' ? (
            <>
              <AuthAlert
                variant="success"
                title={
                  state.status === 'ACTIVE'
                    ? 'Почта подтверждена. Аккаунт активирован.'
                    : 'Почта подтверждена'
                }
              >
                {state.status === 'PENDING' ? (
                  <p>
                    Учётная запись ожидает одобрения администратора. После одобрения вы сможете
                    войти.
                  </p>
                ) : (
                  <p>Теперь вы можете войти в приложение.</p>
                )}
              </AuthAlert>
              <div className="flex flex-col gap-2 text-sm">
                <Link to="/login" className="text-primary underline-offset-4 hover:underline">
                  Перейти ко входу
                </Link>
              </div>
            </>
          ) : null}

          {state.kind === 'error' ? (
            <>
              <AuthAlert variant="error" title="Не удалось подтвердить почту">
                <p>{state.message}</p>
              </AuthAlert>
              <form
                className="flex flex-col gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleResend();
                }}
                noValidate
              >
                <FormField
                  id="verify-resend-email"
                  label="Электронная почта"
                  hint="Отправим новое письмо, если аккаунт ещё не подтверждён."
                  error={emailError}
                >
                  <input
                    id="verify-resend-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                    }}
                    className={controlClassName}
                    aria-invalid={emailError !== undefined ? true : undefined}
                    aria-describedby={
                      emailError !== undefined
                        ? 'verify-resend-email-error'
                        : 'verify-resend-email-hint'
                    }
                  />
                </FormField>
                <Button type="submit" variant="outline" disabled={resending}>
                  {resending ? 'Отправляем…' : 'Отправить письмо повторно'}
                </Button>
                {resendMessage !== null ? (
                  <AuthAlert variant="success">{resendMessage}</AuthAlert>
                ) : null}
                {resendError !== null ? <AuthAlert variant="error">{resendError}</AuthAlert> : null}
              </form>
              <Link to="/login" className="text-sm text-primary underline-offset-4 hover:underline">
                Перейти ко входу
              </Link>
            </>
          ) : null}
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
