import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { ApiError } from '@/shared/api/client';
import { EMPTY_ADDRESS, formatAddress, validateAddress } from '@/shared/lib/address';
import { AddressFields } from '@/shared/ui/AddressFields';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { register as registerAccount, type RegisterRequest } from '@/features/auth/api/authApi';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { AuthLayout } from '@/features/auth/ui/AuthLayout';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

const publicRoles = ['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'COURIER'] as const;

const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, 'Укажите электронную почту')
      .pipe(
        z
          .email('Некорректный адрес электронной почты')
          .max(254, 'Адрес электронной почты слишком длинный'),
      ),
    password: z
      .string()
      .min(12, 'Пароль должен содержать не менее 12 символов')
      .max(128, 'Пароль должен содержать не более 128 символов'),
    fullName: z
      .string()
      .trim()
      .min(1, 'Укажите имя')
      .max(255, 'Имя не должно превышать 255 символов'),
    phone: z
      .string()
      .trim()
      .max(32, 'Телефон не должен превышать 32 символа')
      .optional()
      .or(z.literal('')),
    role: z.enum(publicRoles, { error: 'Выберите роль' }),
    supplierName: z
      .string()
      .trim()
      .max(255, 'Название не должно превышать 255 символов')
      .optional()
      .or(z.literal('')),
    pickupAddress: z.object({
      city: z.string(),
      street: z.string(),
      house: z.string(),
      office: z.string(),
    }),
  })
  .superRefine((values, ctx) => {
    if (values.role !== 'SUPPLIER') {
      return;
    }
    if ((values.supplierName ?? '').trim() === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['supplierName'],
        message: 'Укажите название поставщика',
      });
    }
    const addressErrors = validateAddress(values.pickupAddress);
    if (addressErrors.city !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['pickupAddress', 'city'],
        message: addressErrors.city,
      });
    }
    if (addressErrors.street !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['pickupAddress', 'street'],
        message: addressErrors.street,
      });
    }
    if (addressErrors.house !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['pickupAddress', 'house'],
        message: addressErrors.house,
      });
    }
    if (addressErrors.address !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['pickupAddress'],
        message: addressErrors.address,
      });
    }
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [registeredRole, setRegisteredRole] = useState<RegisterRequest['role'] | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      password: '',
      fullName: '',
      phone: '',
      role: 'ORGANIZER',
      supplierName: '',
      pickupAddress: { ...EMPTY_ADDRESS },
    },
  });

  const role = useWatch({ control, name: 'role' });
  const isSupplier = role === 'SUPPLIER';

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const payload: RegisterRequest = {
      email: values.email.trim(),
      password: values.password,
      fullName: values.fullName.trim(),
      role: values.role,
      ...(values.phone !== undefined && values.phone.trim() !== ''
        ? { phone: values.phone.trim() }
        : {}),
      ...(values.role === 'SUPPLIER'
        ? {
            supplierName: values.supplierName?.trim() ?? '',
            pickupAddress: formatAddress(values.pickupAddress),
          }
        : {}),
    };

    try {
      await registerAccount(payload);
      setRegisteredEmail(payload.email);
      setRegisteredRole(payload.role);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 409 && error.code === 'EMAIL_TAKEN') {
        setError('email', {
          type: 'server',
          message: 'Адрес электронной почты уже используется',
        });
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        const fieldErrors = getServerFieldErrors(error);
        const knownFields = [
          'email',
          'password',
          'fullName',
          'phone',
          'role',
          'supplierName',
          'pickupAddress',
        ] as const;
        let applied = false;
        for (const field of knownFields) {
          const message = fieldErrors[field];
          if (message !== undefined) {
            setError(field, { type: 'server', message });
            applied = true;
          }
        }
        if (!applied) {
          setFormError(error.message);
        }
        return;
      }
      setFormError(errorToMessage(error));
    }
  });

  if (registeredEmail !== null) {
    return (
      <AuthLayout>
        <Card>
          <CardHeader>
            <CardTitle>Регистрация завершена</CardTitle>
            <CardDescription>Осталось подтвердить адрес электронной почты.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <AuthAlert variant="success" title="Проверьте почту">
              <p>
                Мы отправили письмо со ссылкой подтверждения на {registeredEmail}. Перейдите по
                ссылке из письма.
              </p>
              {registeredRole === 'SUPPLIER' ? (
                <p>
                  После подтверждения почты заявка поставщика ожидает одобрения администратором.
                </p>
              ) : null}
            </AuthAlert>
            <div className="flex flex-col gap-2 text-sm">
              <Link to="/login" className="text-primary underline-offset-4 hover:underline">
                Перейти ко входу
              </Link>
              <Link
                to="/verify"
                className="text-muted-foreground underline-offset-4 hover:underline"
              >
                Открыть страницу подтверждения
              </Link>
            </div>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Регистрация</CardTitle>
          <CardDescription>
            Создайте учётную запись. Роль администратора недоступна.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {formError !== null ? <AuthAlert variant="error">{formError}</AuthAlert> : null}

          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void onSubmit(event);
            }}
            noValidate
          >
            <FormField id="register-email" label="Электронная почта" error={errors.email?.message}>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                className={controlClassName}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
                {...register('email')}
              />
            </FormField>

            <FormField
              id="register-password"
              label="Пароль"
              hint="От 12 до 128 символов."
              error={errors.password?.message}
            >
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                className={controlClassName}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={
                  errors.password ? 'register-password-error' : 'register-password-hint'
                }
                {...register('password')}
              />
            </FormField>

            <FormField
              id="register-full-name"
              label="Имя и фамилия"
              error={errors.fullName?.message}
            >
              <input
                id="register-full-name"
                type="text"
                autoComplete="name"
                className={controlClassName}
                aria-invalid={errors.fullName ? true : undefined}
                aria-describedby={errors.fullName ? 'register-full-name-error' : undefined}
                {...register('fullName')}
              />
            </FormField>

            <FormField id="register-phone" label="Телефон" error={errors.phone?.message}>
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel"
                className={controlClassName}
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={errors.phone ? 'register-phone-error' : undefined}
                {...register('phone')}
              />
            </FormField>

            <FormField id="register-role" label="Роль" error={errors.role?.message}>
              <select
                id="register-role"
                className={controlClassName}
                aria-invalid={errors.role ? true : undefined}
                aria-describedby={errors.role ? 'register-role-error' : undefined}
                {...register('role')}
              >
                <option value="ORGANIZER">Организатор</option>
                <option value="PURCHASER">Закупщик</option>
                <option value="SUPPLIER">Поставщик</option>
                <option value="COURIER">Курьер</option>
              </select>
            </FormField>

            {isSupplier ? (
              <>
                <FormField
                  id="register-supplier-name"
                  label="Название поставщика"
                  error={errors.supplierName?.message}
                >
                  <input
                    id="register-supplier-name"
                    type="text"
                    className={controlClassName}
                    aria-invalid={errors.supplierName ? true : undefined}
                    aria-describedby={
                      errors.supplierName ? 'register-supplier-name-error' : undefined
                    }
                    {...register('supplierName')}
                  />
                </FormField>

                <Controller
                  control={control}
                  name="pickupAddress"
                  render={({ field }) => (
                    <AddressFields
                      idPrefix="register-pickup"
                      label="Адрес самовывоза"
                      value={field.value}
                      onChange={field.onChange}
                      errors={{
                        city: errors.pickupAddress?.city?.message,
                        street: errors.pickupAddress?.street?.message,
                        house: errors.pickupAddress?.house?.message,
                        office: errors.pickupAddress?.office?.message,
                        address: errors.pickupAddress?.message,
                      }}
                    />
                  )}
                />
              </>
            ) : null}

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
            </Button>
          </form>

          <p className="text-sm text-muted-foreground">
            Уже есть аккаунт?{' '}
            <Link to="/login" className="text-primary underline-offset-4 hover:underline">
              Войти
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
