import * as React from 'react';

import { cn } from '@/lib/utils';

export type HistoryStatusBadgeTone = 'done' | 'cancelled';

const toneClassNames: Record<HistoryStatusBadgeTone, string> = {
  // 已評價 / 已結束: #F2F5F8, 5px radius.
  done: 'bg-background-status-done rounded-[5px]',
  // 已取消 / 已婉拒 / system cancelled: #F3F1F5, 6px radius.
  cancelled: 'bg-background-status-cancelled rounded-md',
};

/**
 * Status badge for history reservation cards (#1012), matching Design Hub v25
 * `.status-badge`: 12px text, min 24px high, 2px 8px padding, #474D57 text.
 * Fill and radius follow the tone. Scoped here on purpose; the shared Badge
 * "secondary" variant keeps its own look for every other usage.
 */
export function HistoryStatusBadge({
  tone = 'done',
  className,
  children,
}: {
  tone?: HistoryStatusBadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      role="status"
      className={cn(
        'text-text-secondary inline-flex min-h-6 items-center px-2 py-0.5 text-xs font-normal',
        toneClassNames[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
