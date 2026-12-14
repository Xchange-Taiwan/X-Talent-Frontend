'use client';

import { FOCUS_RING_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export interface OnboardingResumeDraftLinkProps {
  onClick: () => void;
  className?: string;
}

/**
 * 繼續上次填寫 (Bonny prototype, #1022): a text action under the first step's
 * fields, 16px / 600 in brand-700 with 4px 6px padding. It is a button (it
 * restores values on this page; it does not navigate).
 */
export function OnboardingResumeDraftLink({
  onClick,
  className,
}: OnboardingResumeDraftLinkProps) {
  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'text-brand-700 rounded-sm px-1.5 py-1 text-base font-semibold hover:underline hover:underline-offset-4',
          FOCUS_RING_CLASSES,
          className
        )}
      >
        繼續上次填寫
      </button>
    </div>
  );
}
