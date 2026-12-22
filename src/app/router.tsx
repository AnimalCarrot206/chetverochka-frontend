import { Route, Routes } from 'react-router-dom';
import { DashboardPage } from '@/pages/dashboard/ui/DashboardPage';
import { ErrorPage } from '@/pages/errors/ui/ErrorPage';
import { NotFoundPage } from '@/pages/errors/ui/NotFoundPage';

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPage />} />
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
            description="Не удалось выполнить запрос. Повторите попытку позже."
          />
        }
      />
      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
