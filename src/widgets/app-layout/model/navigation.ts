import { Bell, LayoutDashboard, UserRound, Users, type LucideIcon } from 'lucide-react';
import type { UserRole } from '@/entities/user/model/types';

export interface NavigationItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  roles?: readonly UserRole[];
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  { to: '/', label: 'Сводка', icon: LayoutDashboard, end: true },
  { to: '/notifications', label: 'Уведомления', icon: Bell },
  { to: '/profile', label: 'Профиль', icon: UserRound },
  { to: '/admin/users', label: 'Пользователи', icon: Users, roles: ['ADMIN'] },
];

export function navigationForRole(role: UserRole): NavigationItem[] {
  return NAVIGATION_ITEMS.filter((item) => item.roles === undefined || item.roles.includes(role));
}
