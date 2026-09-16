import React from 'react';
import { cn } from '@/lib/utils';

export interface SiteContainerProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'main' | 'article';
}

export function SiteContainer({
  children,
  className,
  as: Component = 'div',
  ...props
}: SiteContainerProps) {
  return (
    <Component className={cn('site-container', className)} {...props}>
      {children}
    </Component>
  );
}
