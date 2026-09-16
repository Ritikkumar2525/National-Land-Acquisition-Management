import React from 'react';
import { cn } from '@/lib/utils';
import { Badge } from './Badge';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge = ({ status, className }: StatusBadgeProps) => {
  const normalizedStatus = status.toLowerCase();
  
  const statusConfig: Record<string, { variant: 'default' | 'success' | 'warning' | 'danger' | 'info', dotColor: string, label: string }> = {
    'draft': { variant: 'default', dotColor: 'bg-gray-500', label: 'Draft' },
    'submitted': { variant: 'info', dotColor: 'bg-blue-500', label: 'Submitted' },
    'under-review': { variant: 'warning', dotColor: 'bg-yellow-500', label: 'Under Review' },
    'verified': { variant: 'info', dotColor: 'bg-cyan-500', label: 'Verified' },
    'approved': { variant: 'success', dotColor: 'bg-green-500', label: 'Approved' },
    'rejected': { variant: 'danger', dotColor: 'bg-red-500', label: 'Rejected' },
    'acquired': { variant: 'success', dotColor: 'bg-emerald-500', label: 'Acquired' },
    'closed': { variant: 'default', dotColor: 'bg-gray-500', label: 'Closed' },
  };

  const config = statusConfig[normalizedStatus] || { variant: 'default', dotColor: 'bg-gray-500', label: status };

  return (
    <Badge variant={config.variant} className={cn('gap-1.5', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', config.dotColor)} aria-hidden="true" />
      {config.label}
    </Badge>
  );
};
