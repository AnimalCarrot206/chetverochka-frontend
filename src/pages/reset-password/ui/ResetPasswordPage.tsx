import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { resetPassword } from '@/features/auth/api/authApi';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { AuthLayout } from '@/features/auth/ui/AuthLayout';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

const resetSchema = z.object({
  newPassword: z
    .string()
    .min(12, 'Пароль должен содержать не менее 12 символов')
    .max(128, 'Пароль должен содержать не более 128 символов'),
});

type ResetValues = z.infer<typeof resetSchema>;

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

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const processedRef = useRef(false);
  const [token] = useState<string | null>(() => readHashToken());
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { newPassword: '' },
  });

  useEffect(() => {
    if (processedRef.current) {
      return;
    }
    processedRef.current = true;
    if (token !== null) {
      clearHash();
    }
  }, [token]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (token === null) {
      return;
    }
    try {
      await resetPassword({ token, newPassword: values.newPassword });
      void navigate('/login', {
        replace: true,
        state: { message: 'Пароль изменён. Войдите с новым паролем.' },
      });
    } catch (error: unknown) {
      const fieldErrors = getServerFieldErrors(error);
      if (fieldErrors.newPassword !== undefined) {
        setError('newPassword', { type: 'server', message: fieldErrors.newPassword });
        return;
      }
      setFormError(errorToMessage(error));
    }
  });

  const tokenMissing = token === null;

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Новый пароль</CardTitle>
          <CardDescription>Придумайте пароль длиной от 12 до 128 символов.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {tokenMissing ? (
            <AuthAlert variant="error" title="Ссылка недействительна">
              <p>В ссылке нет токена для сброса пароля. Запросите новое письмо.</p>
              <div>
                <Button asChild variant="outline" size="sm">
                  <Link to="/forgot-password">Запросить новое письмо</Link>
                </Button>
              </div>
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
            <FormField
              id="reset-new-password"
              label="Новый пароль"
              hint="От 12 до 128 символов."
              error={errors.newPassword?.message}
            >
              <input
                id="reset-new-password"
                type="password"
                autoComplete="new-password"
                className={controlClassName}
                aria-invalid={errors.newPassword ? true : undefined}
                aria-describedby={
                  errors.newPassword ? 'reset-new-password-error' : 'reset-new-password-hint'
                }
                {...register('newPassword')}
              />
            </FormField>
            <Button type="submit" disabled={isSubmitting || tokenMissing} className="w-full">
              {isSubmitting ? 'Сохраняем…' : 'Сохранить пароль'}
            </Button>
          </form>

          {formError !== null ? (
            <Link
              to="/forgot-password"
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              Запросить новую ссылку
            </Link>
          ) : null}

          <Link to="/login" className="text-sm text-primary underline-offset-4 hover:underline">
            Вернуться ко входу
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
