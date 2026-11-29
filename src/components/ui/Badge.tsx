import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand' | 'default';
  size?: 'sm' | 'md';
  className?: string;
  dot?: boolean;
}

export function Badge({
  children,
  variant = 'neutral',
  size = 'md',
  className,
  dot = false,
}: BadgeProps) {
  const resolvedVariant = variant === 'default' ? 'neutral' : variant;

  const variantStyles = {
    success:
      'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25',
    warning:
      'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/25',
    danger:
      'bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/25',
    info:
      'bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/25',
    brand:
      'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200 border border-brand-200/80 dark:border-brand-400/25',
    neutral:
      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700',
  };

  const dotStyles = {
    success: 'bg-emerald-600 dark:bg-emerald-400',
    warning: 'bg-amber-500 dark:bg-amber-400',
    danger: 'bg-rose-600 dark:bg-rose-400',
    info: 'bg-sky-600 dark:bg-sky-400',
    brand: 'bg-brand-600 dark:bg-[#E8A700]',
    neutral: 'bg-slate-400 dark:bg-slate-500',
  };

  const sizeStyles = {
    sm: 'px-2 py-0.5 text-xs font-medium rounded-md gap-1',
    md: 'px-2.5 py-0.5 text-xs font-semibold rounded-md gap-1.5',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center tabular-nums whitespace-nowrap',
        variantStyles[resolvedVariant],
        sizeStyles[size],
        className,
      )}
    >
      {dot && (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotStyles[resolvedVariant])} />
      )}
      {children}
    </span>
  );
}
