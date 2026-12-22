import type { ReactNode } from 'react';
import { ThemeToggle } from '@/features/theme/ui/ThemeToggle';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-background px-4 py-10 text-foreground">
      <div className="absolute right-3 top-3 sm:right-4 sm:top-4">
        <ThemeToggle />
      </div>
      <div className="flex w-full max-w-md min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-1 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Четверочка</h1>
          <p className="text-sm text-muted-foreground">
            Подготовка закупок для мероприятий в одном месте.
          </p>
        </header>
        {children}
      </div>
    </main>
  );
}
