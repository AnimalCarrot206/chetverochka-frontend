import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type AlertVariant = 'error' | 'warning' | 'success' | 'info';

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  error: 'border-destructive/50 bg-destructive/10',
  warning: 'border-amber-500/50 bg-amber-500/10',
  success: 'border-primary/50 bg-primary/10',
  info: 'border-border bg-muted',
};

interface AuthAlertProps {
  variant?: AlertVariant;
  title?: string;
  className?: string;
  children?: ReactNode;
}

export function AuthAlert({ variant = 'info', title, className, children }: AuthAlertProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-lg border px-4 py-3 text-sm break-words',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {title !== undefined ? <p className="font-medium">{title}</p> : null}
      {children !== undefined ? <div className="flex flex-col gap-2">{children}</div> : null}
    </div>
  );
}
