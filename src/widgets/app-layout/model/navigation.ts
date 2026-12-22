import {
  Bell,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  Mail,
  Map as MapIcon,
  Package,
  ScrollText,
  ShoppingCart,
  Tags,
  Truck,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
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
  { to: '/events', label: 'Мероприятия', icon: CalendarDays, roles: ['ORGANIZER'] },
  {
    to: '/requests',
    label: 'Заявки',
    icon: ClipboardList,
    roles: ['ORGANIZER', 'PURCHASER'],
    end: true,
  },
  { to: '/requests/free', label: 'Свободные заявки', icon: Inbox, roles: ['PURCHASER'], end: true },
  {
    to: '/orders',
    label: 'Заказы',
    icon: ShoppingCart,
    roles: ['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'COURIER'],
  },
  { to: '/orders/free', label: 'Свободные заказы', icon: Package, roles: ['COURIER'], end: true },
  { to: '/deliveries', label: 'Доставки', icon: Truck, roles: ['COURIER'] },
  { to: '/deliveries/route', label: 'Маршрут', icon: MapIcon, roles: ['COURIER'] },
  { to: '/invitations', label: 'Приглашения', icon: Mail, roles: ['SUPPLIER'] },
  {
    to: '/products',
    label: 'Каталог',
    icon: Package,
    roles: ['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'ADMIN'],
  },
  { to: '/suppliers', label: 'Поставщики', icon: Truck, roles: ['PURCHASER', 'SUPPLIER'] },
  {
    to: '/reports',
    label: 'Отчёты',
    icon: ChartColumn,
    roles: ['ORGANIZER', 'PURCHASER'],
  },
  { to: '/notifications', label: 'Уведомления', icon: Bell },
  { to: '/profile', label: 'Профиль', icon: UserRound },
  { to: '/admin/users', label: 'Пользователи', icon: Users, roles: ['ADMIN'] },
  { to: '/admin/catalog', label: 'Справочники', icon: Tags, roles: ['ADMIN'] },
  { to: '/admin/audit', label: 'Аудит', icon: ScrollText, roles: ['ADMIN'] },
];

export function navigationForRole(role: UserRole): NavigationItem[] {
  return NAVIGATION_ITEMS.filter((item) => item.roles === undefined || item.roles.includes(role));
}
