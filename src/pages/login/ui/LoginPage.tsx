import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ApiError } from '@/shared/api/client';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { resendVerification } from '@/features/auth/api/authApi';
import {
  errorToMessage,
  getLoginAccountIssue,
  getServerFieldErrors,
  type LoginAccountIssue,
} from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { AuthLayout } from '@/features/auth/ui/AuthLayout';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Укажите электронную почту')
    .pipe(
      z
        .email('Некорректный адрес электронной почты')
        .max(254, 'Адрес электронной почты слишком длинный'),
    ),
  password: z.string().min(1, 'Укажите пароль').max(1024, 'Слишком длинный пароль'),
});

type LoginValues = z.infer<typeof loginSchema>;

function readLocationState(state: unknown): { message: string | null; from: string } {
  if (typeof state !== 'object' || state === null) {
    return { message: null, from: '/' };
  }
  const record = state as Record<string, unknown>;
  const message = typeof record.message === 'string' ? record.message : null;
  const from =
    typeof record.from === 'string' && record.from.startsWith('/') && record.from !== '/login'
      ? record.from
      : '/';
  return { message, from };
}

export function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const titleId = useId();
  const locationState = readLocationState(location.state);
  const [formError, setFormError] = useState<string | null>(null);
  const [accountIssue, setAccountIssue] = useState<LoginAccountIssue | null>(null);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setAccountIssue(null);
    setResendMessage(null);
    setResendError(null);

    try {
      await auth.login({ email: values.email.trim(), password: values.password });
      void navigate(locationState.from, { replace: true });
    } catch (error: unknown) {
      const issue = getLoginAccountIssue(error, values.email.trim());
      if (issue !== null) {
        setAccountIssue(issue);
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        setFormError(error.message);
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        const fieldErrors = getServerFieldErrors(error);
        let applied = false;
        if (fieldErrors.email !== undefined) {
          setError('email', { type: 'server', message: fieldErrors.email });
          applied = true;
        }
        if (fieldErrors.password !== undefined) {
          setError('password', { type: 'server', message: fieldErrors.password });
          applied = true;
        }
        if (!applied) {
          setFormError(error.message);
        }
        return;
      }
      setFormError(errorToMessage(error));
    }
  });

  const handleResend = async (): Promise<void> => {
    if (accountIssue === null) {
      return;
    }
    setResending(true);
    setResendError(null);
    setResendMessage(null);
    try {
      await resendVerification(accountIssue.email);
      setResendMessage('Если адрес зарегистрирован, письмо отправлено повторно.');
    } catch (error: unknown) {
      setResendError(errorToMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout>
      <Card aria-labelledby={titleId}>
        <CardHeader>
          <CardTitle id={titleId}>Вход</CardTitle>
          <CardDescription>Войдите, чтобы продолжить работу.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {locationState.message !== null ? (
            <AuthAlert variant="success">{locationState.message}</AuthAlert>
          ) : null}

          {accountIssue?.code === 'ACCOUNT_PENDING' ? (
            <AuthAlert variant="warning" title="Учётная запись ожидает одобрения">
              <p>
                Почта подтверждена, но доступ откроется после одобрения администратором. Дождитесь
                одобрения и попробуйте войти снова.
              </p>
            </AuthAlert>
          ) : null}

          {accountIssue?.code === 'ACCOUNT_BLOCKED' ? (
            <AuthAlert variant="error" title="Учётная запись заблокирована">
              <p>Доступ к аккаунту ограничен. Обратитесь к администратору сервиса.</p>
            </AuthAlert>
          ) : null}

          {accountIssue?.code === 'EMAIL_UNVERIFIED' ? (
            <AuthAlert variant="warning" title="Подтвердите адрес электронной почты">
              <p>
                Мы отправили ссылку подтверждения на {accountIssue.email}. Перейдите по ней из
                письма, затем войдите снова.
              </p>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={resending}
                  onClick={() => void handleResend()}
                >
                  {resending ? 'Отправляем…' : 'Отправить письмо повторно'}
                </Button>
              </div>
              {resendMessage !== null ? <p role="status">{resendMessage}</p> : null}
              {resendError !== null ? <p role="alert">{resendError}</p> : null}
            </AuthAlert>
          ) : null}

          {formError !== null ? <AuthAlert variant="error">{formError}</AuthAlert> : null}

          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void onSubmit(event);
            }}
            noValidate
          >
            <FormField id="login-email" label="Электронная почта" error={errors.email?.message}>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className={controlClassName}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                {...register('email')}
              />
            </FormField>

            <FormField id="login-password" label="Пароль" error={errors.password?.message}>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className={controlClassName}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                {...register('password')}
              />
            </FormField>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Входим…' : 'Войти'}
            </Button>
          </form>

          <div className="flex flex-col gap-2 text-sm">
            <Link to="/forgot-password" className="text-primary underline-offset-4 hover:underline">
              Забыли пароль?
            </Link>
            <p className="text-muted-foreground">
              Нет аккаунта?{' '}
              <Link to="/register" className="text-primary underline-offset-4 hover:underline">
                Зарегистрироваться
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
