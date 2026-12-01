'use client';

import { Compass } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { TagDisplay } from '@/types/user';

export interface MenteeWatchedPositionsCardProps {
  /**
   * Positions the learner wants to explore. Skills and topics are not tied to
   * a position until the backend stores them per position (#964 / #1000).
   */
  positions: ReadonlyArray<TagDisplay>;
  className?: string;
}

export function MenteeWatchedPositionsCard({
  positions,
  className,
}: MenteeWatchedPositionsCardProps) {
  return (
    <aside
      aria-label="關注的職位"
      data-testid="mentee-watched-positions-card"
      className={cn(
        'border-background-border bg-background-white w-full rounded-2xl border p-6 shadow-xs md:max-w-[695px] xl:max-w-[414px]',
        className
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-text-primary text-lg font-bold">關注的職位</h2>
        <Compass
          className="text-text-tertiary size-5 shrink-0"
          aria-hidden="true"
        />
      </div>

      {positions.length === 0 ? (
        <p className="text-text-tertiary text-sm">尚未選擇職位</p>
      ) : (
        <ul className="divide-background-border flex flex-col divide-y">
          {positions.map((position, index) => (
            <li
              key={`${position.subject_group}-${index}`}
              className="text-text-primary py-3 text-sm font-semibold break-words first:pt-1 last:pb-1"
            >
              {position.subject}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
