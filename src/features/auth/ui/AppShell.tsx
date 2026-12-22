import { LogOut } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '@/entities/user/model/types';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/cn';
import { useAuth } from '../model/auth-context';

export function AppShell() {
  const auth = useAuth();
  const user = auth.user;

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link to="/" className="text-base font-semibold tracking-tight">
            Четверочка
          </Link>
          {user !== null ? (
            <nav className="flex min-w-0 flex-wrap items-center gap-2" aria-label="Основная навигация">
              <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:inline">
                {user.email}
              </span>
              <Badge variant="secondary" className="whitespace-nowrap">
                {ROLE_LABELS[user.role]}
              </Badge>
              <span className="hidden text-xs text-muted-foreground md:inline">
                {ACCOUNT_STATUS_LABELS[user.status]}
              </span>
              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-2 py-1 text-sm font-medium transition-colors hover:bg-muted',
                    isActive ? 'bg-muted text-foreground' : 'text-muted-foreground',
                  )
                }
              >
                Профиль
              </NavLink>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void auth.logout()}
              >
                <LogOut className="size-4" aria-hidden="true" />
                Выйти
              </Button>
            </nav>
          ) : null}
        </div>
      </header>
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
