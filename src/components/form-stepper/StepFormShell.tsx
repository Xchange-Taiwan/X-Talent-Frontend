'use client';

import { Loader2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import {
  revealBelowHeader,
  STEP_FORM_CARD_ATTRIBUTE,
} from '@/lib/ui/scrollBelowHeader';
import { cn } from '@/lib/utils';

import { STEP_HEADING_SELECTOR } from './StepHeading';
import { StepProgress, type StepProgressStep } from './StepProgress';

export type StepFormShellStep = StepProgressStep;

export interface StepFormShellProps {
  steps: readonly StepFormShellStep[];
  currentIndex: number;
  children: ReactNode;
  onPrev: () => void;
  onNext: () => void;
  /** Shown above the step title, e.g. 「Hi Jack」. */
  greeting?: ReactNode;
  /**
   * Replaces the centered greeting + title with the step's own heading, e.g.
   * a left-aligned question with an inline counter (#1021). Render it with
   * `StepHeading` so it can take focus on a step change.
   */
  heading?: ReactNode;
  prevLabel?: string;
  nextLabel?: string;
  submitLabel?: string;
  isSubmitting?: boolean;
  /** Disables 上一步 (e.g. while saving). 上一步 on step 1 is still clickable so the caller can leave the flow. */
  prevDisabled?: boolean;
  /** Hide 上一步 (e.g. the first page of a flow with nothing to go back to). */
  showPrev?: boolean;
  /**
   * Set (in the same render as the step change) when the caller moves focus
   * and scrolls itself for this step change, e.g. 完成建立 jumping back to an
   * invalid field. The shell then skips its card reveal and title focus
   * instead of racing the caller's scroll. Only read when the step changes.
   */
  skipStepReveal?: boolean;
  className?: string;
}

/**
 * Presentational frame for multi-step forms: a segmented progress bar, a
 * centered card, the current step title and 上一步 / 下一步 actions. Step
 * state and validation live in `useStepForm`; this component never submits on
 * its own — both buttons are `type="button"` and call the provided handlers.
 */
export function StepFormShell({
  steps,
  currentIndex,
  children,
  onPrev,
  onNext,
  greeting,
  heading,
  prevLabel = '上一步',
  nextLabel = '下一步',
  submitLabel = '完成建立',
  isSubmitting = false,
  prevDisabled = false,
  showPrev = true,
  skipStepReveal = false,
  className,
}: StepFormShellProps) {
  const total = steps.length;
  const current = steps[currentIndex];
  const isLast = currentIndex === total - 1;
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // On 下一步 / 上一步, bring the card top (with the progress bar) back into
  // view just below the fixed header + announcement banner (#1003), and
  // move focus to the new step title so keyboard and screen-reader users
  // land at the top of the next page instead of on a button that moved.
  // The focus call must not scroll on its own, or the browser would put the
  // title under the fixed header again.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (skipStepReveal) return;
    revealBelowHeader(cardRef.current);
    (
      headingRef.current ??
      cardRef.current?.querySelector<HTMLElement>(STEP_HEADING_SELECTOR)
    )?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per step change only
  }, [currentIndex]);

  return (
    <section className={cn('mx-auto w-full px-5 py-8 sm:py-12', className)}>
      <div
        ref={cardRef}
        data-testid="step-form-card"
        {...{ [STEP_FORM_CARD_ATTRIBUTE]: '' }}
        // One card width for every step (Bonny 12/09 prototype, #1015):
        // 928px max, 1px border, 16px radius, 24px side padding on mobile
        // growing to 48px. `@container` makes the card the size container for
        // StepProgress: it switches between stepper and segments by the card's
        // content width (>= 48rem), like the prototype, not by the viewport.
        className="bg-background-white border-background-border shadow-onboarding-card @container mx-auto w-full max-w-[58rem] rounded-2xl border px-[clamp(24px,5.5vw,48px)] pb-6 sm:pb-10"
      >
        <StepProgress steps={steps} currentIndex={currentIndex} />

        {/*
          Keyed by step so each page re-mounts with a short enter animation:
          the whole page fades from 55% to 100% in 140ms, with no movement
          (Bonny 12/09 prototype, #1015); skipped for users who prefer reduced
          motion. The 42rem column is centred in the card, as in the prototype.
        */}
        <div
          key={current?.id}
          data-testid="step-form-page"
          className="motion-safe:animate-step-crossfade mx-auto w-full max-w-2xl pt-8"
        >
          {!heading && greeting && (
            <p className="text-brand-700 mb-1 text-center text-sm font-medium">
              {greeting}
            </p>
          )}
          {heading ?? (
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="text-text-primary mb-8 text-center text-2xl font-bold tracking-wide outline-none sm:text-[26.88px]"
            >
              {current?.title}
            </h2>
          )}

          <div className="space-y-6">{children}</div>
        </div>

        <div className="mt-10 flex items-center justify-between gap-4">
          {showPrev && (
            <Button
              type="button"
              variant="ghost"
              // Height, 16px radius and the single no-offset focus ring come from
              // the shared Button (#1010).
              className="text-text-primary min-w-[88px] shrink-0 px-4 font-medium"
              onClick={onPrev}
              disabled={prevDisabled || isSubmitting}
            >
              {prevLabel}
            </Button>
          )}
          <Button
            type="button"
            variant="default"
            className={cn(
              // Fill, text, hover, focus ring, 44px height, 16px radius and
              // the busy (「儲存中...」) state come from the shared primary
              // Button (#1005 → site-wide in #1010); only layout lives here.
              'flex-1 px-6 whitespace-nowrap sm:min-w-[200px] sm:flex-none',
              // Alone in the row: full width on mobile, right-aligned from sm up.
              !showPrev && 'sm:ml-auto'
            )}
            onClick={onNext}
            loading={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
                儲存中...
              </>
            ) : isLast ? (
              submitLabel
            ) : (
              nextLabel
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}
