import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/features/auth/ui/AppShell';
import { RequireAuth } from '@/features/auth/ui/RequireAuth';
import { ForgotPasswordPage } from '@/pages/forgot-password/ui/ForgotPasswordPage';
import { LoginPage } from '@/pages/login/ui/LoginPage';
import { ProfilePage } from '@/pages/profile/ui/ProfilePage';
import { RegisterPage } from '@/pages/register/ui/RegisterPage';
import { ResetPasswordPage } from '@/pages/reset-password/ui/ResetPasswordPage';
import { VerifyPage } from '@/pages/verify/ui/VerifyPage';
import { DashboardPage } from '@/pages/dashboard/ui/DashboardPage';
import { ErrorPage } from '@/pages/errors/ui/ErrorPage';
import { NotFoundPage } from '@/pages/errors/ui/NotFoundPage';

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify" element={<VerifyPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route
        path="/403"
        element={
          <ErrorPage
            code="403"
            title="Доступ запрещён"
            description="У вашей учётной записи нет прав на этот раздел."
          />
        }
      />
      <Route
        path="/500"
        element={
          <ErrorPage
            code="500"
            title="Ошибка сервера"
            description="Не удалось выполнить запрос. Попробуйте ещё раз позже."
          />
        }
      />
      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}
