import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export const inputClassName =
  'min-h-10 w-full min-w-0 rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground transition-colors placeholder:text-muted-foreground aria-[invalid=true]:border-destructive';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(inputClassName, className)} {...props} />;
}
