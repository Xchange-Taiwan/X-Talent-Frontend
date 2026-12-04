import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Status badge for history reservation cards (#1012), matching Design Hub v25
 * `.status-badge`: 12px text, min 24px high, 2px 8px padding, 5px radius,
 * #F2F5F8 fill, #474D57 text. Scoped here on purpose; the shared Badge
 * "secondary" variant keeps its own look for every other usage.
 */
export function HistoryStatusBadge({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      role="status"
      className={cn(
        'bg-background-status text-text-secondary inline-flex min-h-6 items-center rounded-[5px] px-2 py-0.5 text-xs font-normal',
        className
      )}
    >
      {children}
    </span>
  );
}
