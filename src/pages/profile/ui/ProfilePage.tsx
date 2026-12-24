import { zodResolver } from '@hookform/resolvers/zod';
import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { changePassword, updateMe } from '@/entities/user/api/userApi';
import { useProfileQuery } from '@/entities/user/api/userQueries';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '@/entities/user/model/types';
import { ApiError } from '@/shared/api/client';
import { formatDateTime } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { PasswordInput } from '@/shared/ui/PasswordInput';
import { errorToMessage, getServerFieldErrors } from '@/features/auth/lib/formErrors';
import { useAuth } from '@/features/auth/model/auth-context';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Укажите имя')
    .max(255, 'Имя не должно превышать 255 символов'),
  phone: z.string().trim().max(32, 'Телефон не должен превышать 32 символа'),
});

type ProfileValues = z.infer<typeof profileSchema>;

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Укажите текущий пароль').max(1024, 'Слишком длинный пароль'),
  newPassword: z
    .string()
    .min(12, 'Пароль должен содержать не менее 12 символов')
    .max(128, 'Пароль должен содержать не более 128 символов'),
});

type PasswordValues = z.infer<typeof passwordSchema>;

export function ProfilePage() {
  const auth = useAuth();
  const user = auth.user;
  const profileQuery = useProfileQuery(user);
  const currentUser = profileQuery.data ?? user;

  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName ?? '',
      phone: user?.phone ?? '',
    },
  });

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  useEffect(() => {
    if (user !== null) {
      profileForm.reset({ fullName: user.fullName, phone: user.phone ?? '' });
    }
  }, [user, profileForm]);

  if (user === null || currentUser === null) {
    return null;
  }

  const onSubmitProfile = profileForm.handleSubmit(async (values) => {
    setProfileSuccess(null);
    setProfileError(null);
    setConflict(false);
    const phone = values.phone.trim();
    try {
      const response = await updateMe({
        version: currentUser.version,
        fullName: values.fullName.trim(),
        phone: phone === '' ? null : phone,
      });
      auth.updateUser(response.data);
      setProfileSuccess('Профиль обновлён.');
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        const fieldErrors = getServerFieldErrors(error);
        let applied = false;
        if (fieldErrors.fullName !== undefined) {
          profileForm.setError('fullName', { type: 'server', message: fieldErrors.fullName });
          applied = true;
        }
        if (fieldErrors.phone !== undefined) {
          profileForm.setError('phone', { type: 'server', message: fieldErrors.phone });
          applied = true;
        }
        if (!applied) {
          setProfileError(error.message);
        }
        return;
      }
      setProfileError(errorToMessage(error));
    }
  });

  const handleRefreshProfile = async (): Promise<void> => {
    setRefreshing(true);
    setProfileError(null);
    try {
      const fresh = await auth.refreshUser();
      profileForm.reset({ fullName: fresh.fullName, phone: fresh.phone ?? '' });
      setConflict(false);
      setProfileSuccess('Данные обновлены. Проверьте изменения и сохраните снова.');
    } catch (error: unknown) {
      setProfileError(errorToMessage(error));
    } finally {
      setRefreshing(false);
    }
  };

  const onSubmitPassword = passwordForm.handleSubmit(async (values) => {
    setPasswordSuccess(null);
    setPasswordError(null);
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset({ currentPassword: '', newPassword: '' });
      setPasswordSuccess('Пароль изменён. Войдите снова с новым паролем.');
      await auth.logout('Пароль изменён. Войдите снова с новым паролем.');
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 400) {
        const fieldErrors = getServerFieldErrors(error);
        let applied = false;
        if (fieldErrors.currentPassword !== undefined) {
          passwordForm.setError('currentPassword', {
            type: 'server',
            message: fieldErrors.currentPassword,
          });
          applied = true;
        }
        if (fieldErrors.newPassword !== undefined) {
          passwordForm.setError('newPassword', {
            type: 'server',
            message: fieldErrors.newPassword,
          });
          applied = true;
        }
        if (!applied) {
          setPasswordError(error.message);
        }
        return;
      }
      setPasswordError(errorToMessage(error));
    }
  });

  const profileErrors = profileForm.formState.errors;
  const passwordErrors = passwordForm.formState.errors;

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 px-4 py-6 text-foreground sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Профиль</h1>
        <p className="text-sm text-muted-foreground">
          Личные данные, статус учётной записи и пароль.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Учётная запись</CardTitle>
          <CardDescription>Основные сведения о пользователе.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Роль:</span>
            <Badge variant="secondary">{ROLE_LABELS[currentUser.role]}</Badge>
            <span className="text-muted-foreground">Статус:</span>
            <StatusBadge
              status={currentUser.status}
              label={ACCOUNT_STATUS_LABELS[currentUser.status]}
            />
          </div>
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-[9rem_1fr]">
            <dt className="text-muted-foreground">Электронная почта</dt>
            <dd className="min-w-0 break-words">{currentUser.email}</dd>
            <dt className="text-muted-foreground">Дата регистрации</dt>
            <dd>{formatDateTime(currentUser.createdAt)}</dd>
          </dl>
          {currentUser.supplier !== null ? (
            <dl className="grid grid-cols-1 gap-2 border-t border-border pt-3 sm:grid-cols-[9rem_1fr]">
              <dt className="text-muted-foreground">Поставщик</dt>
              <dd className="min-w-0 break-words">{currentUser.supplier.name}</dd>
              <dt className="text-muted-foreground">Адрес самовывоза</dt>
              <dd className="min-w-0 break-words">{currentUser.supplier.pickupAddress}</dd>
            </dl>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Редактирование профиля</CardTitle>
          <CardDescription>
            Имя и телефон можно изменить. Почта и роль неизменяемы. После смены пароля потребуется
            войти заново.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {profileSuccess !== null ? (
            <AuthAlert variant="success">{profileSuccess}</AuthAlert>
          ) : null}
          {profileError !== null ? <AuthAlert variant="error">{profileError}</AuthAlert> : null}
          {conflict ? (
            <AuthAlert variant="warning" title="Данные уже изменены">
              <p>
                Введённые значения сохранены в форме. Обновите актуальные данные и повторите
                сохранение.
              </p>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={refreshing}
                  onClick={() => void handleRefreshProfile()}
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  {refreshing ? 'Обновляем…' : 'Обновить данные'}
                </Button>
              </div>
            </AuthAlert>
          ) : null}

          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void onSubmitProfile(event);
            }}
            noValidate
          >
            <FormField
              id="profile-full-name"
              label="Имя и фамилия"
              error={profileErrors.fullName?.message}
            >
              <input
                id="profile-full-name"
                type="text"
                autoComplete="name"
                className={controlClassName}
                aria-invalid={profileErrors.fullName ? true : undefined}
                aria-describedby={profileErrors.fullName ? 'profile-full-name-error' : undefined}
                {...profileForm.register('fullName')}
              />
            </FormField>

            <FormField id="profile-phone" label="Телефон" error={profileErrors.phone?.message}>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                className={controlClassName}
                aria-invalid={profileErrors.phone ? true : undefined}
                aria-describedby={profileErrors.phone ? 'profile-phone-error' : undefined}
                {...profileForm.register('phone')}
              />
            </FormField>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                {profileForm.formState.isSubmitting ? 'Сохраняем…' : 'Сохранить изменения'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Смена пароля</CardTitle>
          <CardDescription>
            Пароль от 12 до 128 символов. Все сеансы будут завершены.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {passwordSuccess !== null ? (
            <AuthAlert variant="success">{passwordSuccess}</AuthAlert>
          ) : null}
          {passwordError !== null ? <AuthAlert variant="error">{passwordError}</AuthAlert> : null}

          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void onSubmitPassword(event);
            }}
            noValidate
          >
            <FormField
              id="profile-current-password"
              label="Текущий пароль"
              error={passwordErrors.currentPassword?.message}
            >
              <PasswordInput
                id="profile-current-password"
                autoComplete="current-password"
                aria-invalid={passwordErrors.currentPassword ? true : undefined}
                aria-describedby={
                  passwordErrors.currentPassword ? 'profile-current-password-error' : undefined
                }
                {...passwordForm.register('currentPassword')}
              />
            </FormField>

            <FormField
              id="profile-new-password"
              label="Новый пароль"
              hint="От 12 до 128 символов."
              error={passwordErrors.newPassword?.message}
            >
              <PasswordInput
                id="profile-new-password"
                autoComplete="new-password"
                aria-invalid={passwordErrors.newPassword ? true : undefined}
                aria-describedby={
                  passwordErrors.newPassword
                    ? 'profile-new-password-error'
                    : 'profile-new-password-hint'
                }
                {...passwordForm.register('newPassword')}
              />
            </FormField>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
                {passwordForm.formState.isSubmitting ? 'Сохраняем…' : 'Сменить пароль'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
