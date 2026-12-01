'use client';

import { Loader2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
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
  /** Small label above the greeting, e.g. 「建立導師資料」. */
  eyebrow?: ReactNode;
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
  eyebrow,
  greeting,
  prevLabel = '上一步',
  nextLabel = '下一步',
  submitLabel = '完成建立',
  isSubmitting = false,
  prevDisabled = false,
  showPrev = true,
  className,
}: StepFormShellProps) {
  const total = steps.length;
  const current = steps[currentIndex];
  const isLast = currentIndex === total - 1;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // Move focus to the new step title so keyboard and screen-reader users
  // land at the top of the next page instead of on a button that moved.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView?.({ block: 'start' });
  }, [currentIndex]);

  return (
    <section
      className={cn(
        'mx-auto w-full max-w-[760px] px-4 py-8 sm:py-12',
        className
      )}
    >
      <div className="bg-background-white border-background-border rounded-2xl border p-6 shadow-sm sm:p-10">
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

        {eyebrow && (
          <p className="text-text-tertiary mb-1 text-xs font-medium">
            {eyebrow}
          </p>
        )}
        {greeting && (
          <p className="text-brand-700 mb-2 text-base font-medium">
            {greeting}
          </p>
        )}
        {/*
          Keyed by step so each page re-mounts with a short enter animation
          (fade + slight rise, as in the prototype); skipped for users who
          prefer reduced motion.
        */}
        <div
          key={current?.id}
          data-testid="step-form-page"
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
        >
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-text-primary mb-8 scroll-mt-28 text-2xl font-semibold outline-none sm:text-3xl"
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
              'bg-brand-500 text-text-primary hover:bg-brand-600 focus-visible:ring-brand-700 h-11 flex-1 rounded-2xl px-6 font-medium whitespace-nowrap focus-visible:ring-offset-0 sm:min-w-[200px] sm:flex-none',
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
