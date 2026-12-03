import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import {
  getSummaryCellClassName,
  getSummaryGridClassName,
  SUMMARY_LABEL_CLASS_NAME,
} from './profileSummaryLayout';

export interface ProfileSummaryCell {
  key: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
}

export interface ProfileSummaryGridProps {
  cells: ReadonlyArray<ProfileSummaryCell>;
  ariaLabel: string;
  testId: string;
  className?: string;
}

/**
 * Bordered metric row shared by MentorSummaryBar and MenteeSummaryBar so both
 * profile types follow the same Design Hub summary layout (#1006).
 */
export function ProfileSummaryGrid({
  cells,
  ariaLabel,
  testId,
  className,
}: ProfileSummaryGridProps) {
  return (
    <section aria-label={ariaLabel} className={cn('w-full', className)}>
      <div
        data-testid={testId}
        className={getSummaryGridClassName(cells.length)}
      >
        {cells.map((cell, idx) => (
          <div
            key={cell.key}
            className={getSummaryCellClassName(idx, cells.length)}
          >
            <div className={SUMMARY_LABEL_CLASS_NAME}>
              {cell.icon}
              <span>{cell.label}</span>
            </div>
            {cell.content}
          </div>
        ))}
      </div>
    </section>
  );
}
