'use client';

import { FOCUS_RING_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export interface OnboardingResumeDraftLinkProps {
  onClick: () => void;
  /**
   * The field above shows a validation message. Then the link text sits ~6px
   * under that message (never over it); otherwise it is tucked up under the input
   * like the prototype.
   */
  followsFieldError?: boolean;
  className?: string;
}

/**
 * 繼續上次填寫 (Bonny prototype, #1022): a text action under the first step's
 * fields, 16px / 600 in brand-700 with 6px side and 4px bottom padding (2px
 * on top, so the text sits 1 to 4px under the input without covering it). It
 * is a button (it restores values on this page; it does not navigate).
 *
 * Spacing: the step stacks its children with a 24px gap, which left the
 * link's text ~28px under the input. The prototype puts the text 1 to 4px
 * below the input, so without an error message the 24px gap is cancelled (the
 * button's own 2px top padding is what is left). With an error message the gap
 * shrinks to 3px, so the link text sits ~6px under it without overlap.
 */
export function OnboardingResumeDraftLink({
  onClick,
  followsFieldError = false,
  className,
}: OnboardingResumeDraftLinkProps) {
  return (
    <div
      data-testid="onboarding-resume-draft"
      // Cancels the 24px space-y-6 margin the step puts under the field (21px
      // under an error message: the button starts 3px under the message and its
      // text ~6px under it, like the prototype).
      className={followsFieldError ? 'mt-[-21px]' : '-mt-6'}
    >
      <button
        type="button"
        onClick={onClick}
        data-analytics-click="onboarding_resume_draft"
        data-analytics-location="onboarding"
        data-analytics-feature="onboarding"
        className={cn(
          'text-brand-700 rounded-sm px-1.5 pt-0.5 pb-1 text-base font-semibold hover:underline hover:underline-offset-4',
          FOCUS_RING_CLASSES,
          className
        )}
      >
        繼續上次填寫
      </button>
    </div>
  );
}
