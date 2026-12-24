import { ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '@/entities/user/model/types';
import { useAuth } from '@/features/auth/model/auth-context';
import { ThemeToggle } from '@/features/theme/ui/ThemeToggle';
import { Badge } from '@/shared/ui/badge';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/cn';
import { NotificationBell } from '@/widgets/notification-center/ui/NotificationBell';
import { navigationForRole } from '../model/navigation';

export function AppLayout() {
  const auth = useAuth();
  const user = auth.user;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  if (user === null) {
    return null;
  }

  const items = navigationForRole(user.role);
  const showLabels = !collapsed || mobileOpen;

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Закрыть меню"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => {
            setMobileOpen(false);
          }}
        />
      ) : null}

      <aside
        aria-label="Боковая навигация"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-border bg-card transition-transform duration-200 md:static md:z-auto md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'md:w-16 lg:w-64' : 'md:w-64',
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-border px-3">
          <Link
            to="/"
            onClick={() => {
              setMobileOpen(false);
            }}
            className={cn(
              'min-w-0 truncate text-base font-semibold tracking-tight',
              !showLabels && 'md:sr-only lg:not-sr-only',
            )}
          >
            Четверочка
          </Link>
          <button
            type="button"
            aria-label="Закрыть меню"
            onClick={() => {
              setMobileOpen(false);
            }}
            className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Разделы"
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => {
                  setMobileOpen(false);
                }}
                title={!showLabels ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    !showLabels && 'md:justify-center md:px-2 lg:justify-start lg:px-3',
                    isActive
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={cn('size-4 shrink-0', isActive ? 'text-primary' : '')}
                      aria-hidden="true"
                    />
                    <span
                      className={cn('min-w-0 truncate', !showLabels && 'md:sr-only lg:not-sr-only')}
                    >
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2 border-t border-border p-3">
          <div
            className={cn(
              'flex min-w-0 flex-col gap-1 text-xs text-muted-foreground',
              !showLabels && 'md:sr-only lg:not-sr-only',
            )}
          >
            <span className="truncate font-medium text-foreground">{user.fullName}</span>
            <span className="truncate">{user.email}</span>
            <StatusBadge
              status={user.status}
              label={ACCOUNT_STATUS_LABELS[user.status]}
              className="w-fit max-w-full"
            />
          </div>
          <button
            type="button"
            aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
            onClick={() => {
              setCollapsed((value) => !value);
            }}
            className="hidden h-9 items-center justify-center gap-2 rounded-md border border-border text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:inline-flex lg:hidden"
          >
            {collapsed ? (
              <ChevronRight className="size-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="size-4" aria-hidden="true" />
            )}
            <span className={cn(!showLabels && 'sr-only')}>
              {collapsed ? 'Развернуть' : 'Свернуть'}
            </span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-4">
          <button
            type="button"
            aria-label="Открыть меню"
            aria-expanded={mobileOpen}
            onClick={() => {
              setMobileOpen(true);
            }}
            className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <Link to="/" className="min-w-0 flex-1 truncate text-base font-semibold md:hidden">
            Четверочка
          </Link>
          <div className="hidden min-w-0 flex-1 md:block" />

          <span className="hidden max-w-52 truncate text-sm text-muted-foreground xl:inline">
            {user.email}
          </span>
          <Badge variant="secondary" className="hidden whitespace-nowrap sm:inline-flex">
            {ROLE_LABELS[user.role]}
          </Badge>
          <NotificationBell />
          <ThemeToggle />
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Выйти"
            className="h-10"
            onClick={() => void auth.logout()}
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Выйти</span>
          </Button>
        </header>

        <div className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
