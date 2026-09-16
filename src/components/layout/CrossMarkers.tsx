import React from 'react';
import { cn } from '@/lib/utils';

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface CrossMarkersProps {
  corners?: Corner[];
  color?: string;
  className?: string;
}

export function CrossMarkers({
  corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
  color = 'currentColor',
  className,
}: CrossMarkersProps) {
  return (
    <>
      {corners.map((corner) => {
        let positionClasses = '';
        switch (corner) {
          case 'top-left':
            positionClasses = 'top-0 left-0 -translate-x-1/2 -translate-y-1/2';
            break;
          case 'top-right':
            positionClasses = 'top-0 right-0 translate-x-1/2 -translate-y-1/2';
            break;
          case 'bottom-left':
            positionClasses = 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2';
            break;
          case 'bottom-right':
            positionClasses = 'bottom-0 right-0 translate-x-1/2 translate-y-1/2';
            break;
        }

        return (
          <span
            key={corner}
            className={cn('absolute w-4 h-4 pointer-events-none z-10', positionClasses, className)}
            style={{ color }}
          >
            <span className="absolute inset-0 m-auto w-full h-[1px] bg-current" />
            <span className="absolute inset-0 m-auto h-full w-[1px] bg-current" />
          </span>
        );
      })}
    </>
  );
}
