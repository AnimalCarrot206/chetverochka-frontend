import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { forgotPassword } from '@/features/auth/api/authApi';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { AuthLayout } from '@/features/auth/ui/AuthLayout';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

const forgotSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Укажите электронную почту')
    .pipe(z.email('Некорректный адрес электронной почты').max(254, 'Адрес электронной почты слишком длинный')),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await forgotPassword(values.email.trim());
      setSent(true);
    } catch (error: unknown) {
      const fieldErrors = getServerFieldErrors(error);
      if (fieldErrors.email !== undefined) {
        setError('email', { type: 'server', message: fieldErrors.email });
        return;
      }
      setFormError(errorToMessage(error));
    }
  });

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Восстановление пароля</CardTitle>
          <CardDescription>
            Укажите адрес почты — отправим ссылку для смены пароля.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {sent ? (
            <AuthAlert variant="success">
              Если адрес зарегистрирован, письмо отправлено.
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
            <FormField id="forgot-email" label="Электронная почта" error={errors.email?.message}>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                className={controlClassName}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'forgot-email-error' : undefined}
                {...register('email')}
              />
            </FormField>
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Отправляем…' : 'Отправить ссылку'}
            </Button>
          </form>

          <Link to="/login" className="text-sm text-primary underline-offset-4 hover:underline">
            Вернуться ко входу
          </Link>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
