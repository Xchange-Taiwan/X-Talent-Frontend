'use client';

import { Loader2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import {
  revealBelowHeader,
  STEP_CONTENT_ATTRIBUTE,
  STEP_FORM_CARD_ATTRIBUTE,
} from '@/lib/ui/scrollBelowHeader';
import { cn } from '@/lib/utils';

export interface StepFormShellStep {
  id: string;
  title: string;
}

export interface StepFormShellProps {
  steps: readonly StepFormShellStep[];
  currentIndex: number;
  children: ReactNode;
  onPrev: () => void;
  onNext: () => void;
  /** Shown above the step title, e.g. 「Hi Jack」. */
  greeting?: ReactNode;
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
    headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per step change only
  }, [currentIndex]);

  return (
    <section
      className={cn(
        'mx-auto w-full max-w-[760px] px-4 py-8 sm:py-12',
        className
      )}
    >
      <div
        ref={cardRef}
        data-testid="step-form-card"
        {...{ [STEP_FORM_CARD_ATTRIBUTE]: '' }}
        className="bg-background-white border-background-border rounded-2xl border p-6 shadow-sm sm:p-10"
      >
        <div
          role="progressbar"
          aria-label="資料建立進度"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={currentIndex + 1}
          aria-valuetext={`第 ${currentIndex + 1} 步，共 ${total} 步：${current?.title ?? ''}`}
          className="mx-auto mb-8 flex w-full max-w-[360px] gap-2"
        >
          {steps.map((step, index) => (
            <span
              key={step.id}
              data-testid={`step-segment-${step.id}`}
              data-state={
                index < currentIndex
                  ? 'complete'
                  : index === currentIndex
                    ? 'current'
                    : 'upcoming'
              }
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors duration-200',
                index < currentIndex
                  ? 'bg-brand-200'
                  : index === currentIndex
                    ? 'bg-brand-600'
                    : 'bg-background-border'
              )}
            />
          ))}
        </div>

        {greeting && (
          <p className="text-brand-700 mb-1 text-center text-sm font-medium">
            {greeting}
          </p>
        )}
        {/*
          Keyed by step so each page re-mounts with a short enter animation
          (fade + slight rise, as in the prototype); skipped for users who
          prefer reduced motion. STEP_CONTENT_ATTRIBUTE (data-step-content)
          marks it for getAncestorTranslateY (src/lib/ui/scrollBelowHeader.ts),
          which subtracts this in-flight slide-in when measuring a reveal.
        */}
        <div
          key={current?.id}
          data-testid="step-form-page"
          {...{ [STEP_CONTENT_ATTRIBUTE]: '' }}
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
        >
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-text-primary mb-8 text-center text-2xl font-bold tracking-wide outline-none sm:text-[26.88px]"
          >
            {current?.title}
          </h2>

          <div className="space-y-6">{children}</div>
        </div>

        <div className="mt-10 flex items-center justify-between gap-4">
          {showPrev && (
            <Button
              type="button"
              variant="ghost"
              className="text-text-primary h-11 min-w-[88px] shrink-0 rounded-2xl px-4 font-medium focus-visible:ring-offset-0"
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
              // Onboarding primary action (#1005, Jack 12/01): brand-700 fill,
              // white 14px/400 text, brand-800 hover. Keyboard focus is one
              // 2px ring-ring (brand-500) ring straight outside the button, with
              // no white offset band (a double ring fails the visual gate);
              // the lighter teal stands out against the dark fill. While
              // saving it stays at full opacity so the white
              // 「儲存中...」 label remains readable.
              'bg-brand-700 text-text-white hover:bg-brand-800 h-11 flex-1 rounded-2xl px-6 text-sm font-normal whitespace-nowrap focus-visible:ring-offset-0 disabled:opacity-100 sm:min-w-[200px] sm:flex-none',
              // Alone in the row: full width on mobile, right-aligned from sm up.
              !showPrev && 'sm:ml-auto'
            )}
            onClick={onNext}
            disabled={isSubmitting}
            aria-busy={isSubmitting || undefined}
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
