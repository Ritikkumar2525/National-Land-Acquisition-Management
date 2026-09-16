import React from 'react';
import { cn } from '@/lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'bordered' | 'elevated' | 'dark';
  hover?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', hover = false, padding = 'md', children, ...props }, ref) => {
    
    const variants = {
      default: 'bg-[var(--c-surface)] border border-[var(--c-border)] text-[var(--c-text)]',
      bordered: 'bg-[var(--c-surface)] border border-[var(--c-border)] border-l-4 border-l-[var(--c-primary)] text-[var(--c-text)]',
      elevated: 'bg-[var(--c-surface)] shadow-md border border-transparent text-[var(--c-text)]',
      dark: 'bg-[var(--c-primary)] text-white border border-[var(--c-primary-light)]',
    };

    const paddings = {
      none: 'p-0',
      sm: 'p-3',
      md: 'p-6',
      lg: 'p-8',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'rounded-lg overflow-hidden transition-all duration-300',
          variants[variant],
          paddings[padding],
          hover && 'hover:-translate-y-1 hover:shadow-lg',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';
