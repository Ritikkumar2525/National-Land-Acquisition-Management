'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'accent';
  size?: 'sm' | 'md' | 'lg';
  withArrow?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', withArrow, children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center rounded-md font-medium transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none group';
    
    const variants = {
      primary: 'bg-[var(--c-primary)] text-white hover:brightness-110 focus:ring-[var(--c-primary)]',
      secondary: 'bg-[var(--c-surface-alt)] text-[var(--c-text)] hover:bg-black/5 focus:ring-[var(--c-text)]',
      ghost: 'bg-transparent text-[var(--c-text)] hover:bg-[var(--c-surface-alt)] focus:ring-[var(--c-text)]',
      outline: 'border border-[var(--c-border)] bg-transparent hover:bg-[var(--c-surface-alt)] text-[var(--c-text)] focus:ring-[var(--c-text)]',
      accent: 'bg-[var(--c-accent-bright)] text-[var(--c-primary)] hover:shadow-[0_0_15px_var(--c-accent-bright)] focus:ring-[var(--c-accent-bright)]',
    };

    const sizes = {
      sm: 'h-9 px-4 text-sm',
      md: 'h-10 px-6 py-2 text-base',
      lg: 'h-12 px-8 text-lg',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
        {withArrow && (
          <ArrowRight
            className={cn(
              'ml-2 h-4 w-4 transition-transform group-hover:translate-x-1',
              size === 'lg' && 'h-5 w-5',
              size === 'sm' && 'h-3 w-3'
            )}
          />
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
