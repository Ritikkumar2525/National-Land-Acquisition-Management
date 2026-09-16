import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'accent';
  size?: 'sm' | 'md';
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'sm', children, ...props }, ref) => {
    
    const variants = {
      default: 'bg-[var(--c-surface-alt)] text-[var(--c-text)]',
      success: 'bg-[var(--c-success)]/10 text-[var(--c-success)] border border-[var(--c-success)]/20',
      warning: 'bg-[var(--c-warning)]/10 text-[var(--c-warning)] border border-[var(--c-warning)]/20',
      danger: 'bg-[var(--c-danger)]/10 text-[var(--c-danger)] border border-[var(--c-danger)]/20',
      info: 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300',
      accent: 'bg-[var(--c-accent)]/20 text-[var(--c-primary)] border border-[var(--c-accent)]/30',
    };

    const sizes = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
    };

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center rounded-full font-medium',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';
