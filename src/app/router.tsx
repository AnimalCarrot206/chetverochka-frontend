import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/features/auth/ui/RequireAuth';
import { RequireRole } from '@/features/auth/ui/RequireRole';
import { AppLayout } from '@/widgets/app-layout/ui/AppLayout';
import { AdminAuditPage } from '@/pages/admin-audit/ui/AdminAuditPage';
import { AdminCatalogPage } from '@/pages/admin-catalog/ui/AdminCatalogPage';
import { AdminUsersPage } from '@/pages/admin-users/ui/AdminUsersPage';
import { DeliveriesPage } from '@/pages/deliveries/ui/DeliveriesPage';
import { DashboardPage } from '@/pages/dashboard/ui/DashboardPage';
import { DeliveryRoutePage } from '@/pages/delivery-route/ui/DeliveryRoutePage';
import { ErrorPage } from '@/pages/errors/ui/ErrorPage';
import { NotFoundPage } from '@/pages/errors/ui/NotFoundPage';
import { EventDetailsPage } from '@/pages/event-details/ui/EventDetailsPage';
import { EventsPage } from '@/pages/events/ui/EventsPage';
import { ForgotPasswordPage } from '@/pages/forgot-password/ui/ForgotPasswordPage';
import { InvitationDetailsPage } from '@/pages/invitation-details/ui/InvitationDetailsPage';
import { InvitationsPage } from '@/pages/invitations/ui/InvitationsPage';
import { LoginPage } from '@/pages/login/ui/LoginPage';
import { NotificationsPage } from '@/pages/notifications/ui/NotificationsPage';
import { OrderDetailsPage } from '@/pages/order-details/ui/OrderDetailsPage';
import { OrderPaymentPage } from '@/pages/order-payment/ui/OrderPaymentPage';
import { OrdersPage } from '@/pages/orders/ui/OrdersPage';
import { ProductsPage } from '@/pages/products/ui/ProductsPage';
import { ProfilePage } from '@/pages/profile/ui/ProfilePage';
import { RegisterPage } from '@/pages/register/ui/RegisterPage';
import { ReportsPage } from '@/pages/reports/ui/ReportsPage';
import { RequestComparisonPage } from '@/pages/request-comparison/ui/RequestComparisonPage';
import { RequestDetailsPage } from '@/pages/request-details/ui/RequestDetailsPage';
import { RequestReviewPage } from '@/pages/request-review/ui/RequestReviewPage';
import { RequestsPage } from '@/pages/requests/ui/RequestsPage';
import { ResetPasswordPage } from '@/pages/reset-password/ui/ResetPasswordPage';
import { FreeOrdersPage } from '@/pages/free-orders/ui/FreeOrdersPage';
import { FreeRequestsPage } from '@/pages/free-requests/ui/FreeRequestsPage';
import { SuppliersPage } from '@/pages/suppliers/ui/SuppliersPage';
import { VerifyPage } from '@/pages/verify/ui/VerifyPage';

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify" element={<VerifyPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route element={<RequireRole allow={['ORGANIZER']} />}>
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<EventDetailsPage />} />
          </Route>
          <Route element={<RequireRole allow={['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'ADMIN']} />}>
            <Route path="/products" element={<ProductsPage />} />
          </Route>
          <Route element={<RequireRole allow={['ORGANIZER', 'PURCHASER']} />}>
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/requests/free" element={<FreeRequestsPage />} />
            <Route path="/requests/:id" element={<RequestDetailsPage />} />
            <Route path="/requests/:id/comparison" element={<RequestComparisonPage />} />
            <Route path="/requests/:id/review" element={<RequestReviewPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Route>
          <Route element={<RequireRole allow={['COURIER']} />}>
            <Route path="/orders/free" element={<FreeOrdersPage />} />
            <Route path="/deliveries" element={<DeliveriesPage />} />
            <Route path="/deliveries/route" element={<DeliveryRoutePage />} />
          </Route>
          <Route
            element={<RequireRole allow={['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'COURIER']} />}
          >
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailsPage />} />
          </Route>
          <Route element={<RequireRole allow={['ORGANIZER']} />}>
            <Route path="/orders/:id/pay" element={<OrderPaymentPage />} />
          </Route>
          <Route element={<RequireRole allow={['SUPPLIER']} />}>
            <Route path="/invitations" element={<InvitationsPage />} />
            <Route path="/invitations/:id" element={<InvitationDetailsPage />} />
          </Route>
          <Route element={<RequireRole allow={['PURCHASER', 'SUPPLIER']} />}>
            <Route path="/suppliers" element={<SuppliersPage />} />
          </Route>
          <Route element={<RequireRole allow={['ADMIN']} />}>
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/catalog" element={<AdminCatalogPage />} />
            <Route path="/admin/audit" element={<AdminAuditPage />} />
          </Route>
        </Route>
      </Route>

      <Route
        path="/403"
        element={
          <ErrorPage
            code="403"
            title="Доступ запрещён"
            description="У вашей учётной записи нет прав на этот раздел. Вернитесь на главную или войдите под другой учётной записью."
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
