import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '@/entities/user/model/types';
import { useAuth } from '../model/auth-context';
import { SessionLoading } from './RequireAuth';

interface RequireRoleProps {
  allow: readonly UserRole[];
  children?: ReactNode;
}

export function RequireRole({ allow, children }: RequireRoleProps) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.isLoading) {
    return <SessionLoading />;
  }
  if (auth.user === null) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!allow.includes(auth.user.role)) {
    return <Navigate to="/403" replace />;
  }
  return children ?? <Outlet />;
}
