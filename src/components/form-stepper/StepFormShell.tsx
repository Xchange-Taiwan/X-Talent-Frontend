'use client';

import { Check, Loader2, type LucideIcon } from 'lucide-react';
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
  /** Name in the wide-card stepper (#1015); defaults to the title. */
  label?: string;
  /** Caption above the narrow-card segments; defaults to the label. */
  progressLabel?: string;
  /** Shown in the stepper while this step is current; defaults to its number. */
  icon?: LucideIcon;
}

function stepState(
  index: number,
  currentIndex: number
): 'complete' | 'current' | 'upcoming' {
  if (index < currentIndex) return 'complete';
  return index === currentIndex ? 'current' : 'upcoming';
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
  const CurrentIcon = current?.icon;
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
      // `@container`: the stepper / segments switch below follows the width
      // available to the card (prototype: card width >= 48rem), not the
      // viewport.
      className={cn('@container mx-auto w-full px-5 py-8 sm:py-12', className)}
    >
      <div
        ref={cardRef}
        data-testid="step-form-card"
        {...{ [STEP_FORM_CARD_ATTRIBUTE]: '' }}
        // One card width for every step (Bonny 12/09 prototype, #1015):
        // 928px max, 1px border, 16px radius, 24px side padding on mobile
        // growing to 48px.
        className="bg-background-white border-background-border shadow-onboarding-card mx-auto w-full max-w-[58rem] rounded-2xl border px-[clamp(24px,5.5vw,48px)] pb-6 sm:pb-10"
      >
        <div
          data-testid="step-progress-rail"
          className="flex h-[72px] items-center @3xl:h-[84px] @3xl:border-b"
        >
          <div
            role="progressbar"
            aria-label="資料建立進度"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={currentIndex + 1}
            aria-valuetext={`第 ${currentIndex + 1} 步，共 ${total} 步：${current?.title ?? ''}`}
            className="w-full"
          >
            {/* Wide card: numbered stepper with the step names. */}
            <ol
              data-testid="step-stepper"
              className="m-0 hidden list-none items-center justify-between gap-2 p-0 @3xl:flex"
            >
              {steps.map((step, index) => {
                const state = stepState(index, currentIndex);
                const Icon = step.icon;
                return (
                  <li
                    key={step.id}
                    data-testid={`step-stepper-${step.id}`}
                    data-state={state}
                    aria-current={state === 'current' ? 'step' : undefined}
                    className={cn(
                      'flex items-center gap-2 text-sm leading-[21px] whitespace-nowrap',
                      state === 'current'
                        ? 'text-brand-700 font-medium'
                        : 'text-text-secondary'
                    )}
                  >
                    <span
                      data-testid="step-stepper-number"
                      aria-hidden="true"
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-lg text-sm font-medium tabular-nums',
                        state === 'upcoming'
                          ? 'bg-background-bottom text-text-secondary'
                          : 'bg-brand-500 text-text-white'
                      )}
                    >
                      {state === 'complete' ? (
                        <Check className="size-4" strokeWidth={2.5} />
                      ) : state === 'current' && Icon ? (
                        <Icon className="size-4" strokeWidth={2} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span>{step.label ?? step.title}</span>
                  </li>
                );
              })}
            </ol>

            {/* Narrow card: caption with the count above thin segments. */}
            <div
              data-testid="step-progress-compact"
              className="grid gap-3 @3xl:hidden"
            >
              <div
                data-testid="step-progress-caption"
                className="text-text-secondary text-13 flex items-center justify-center gap-2 leading-5 font-medium"
              >
                {CurrentIcon && (
                  <CurrentIcon
                    className="text-brand-700 size-4 shrink-0"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {current?.progressLabel ?? current?.label ?? current?.title}
                </span>
                <span className="font-normal tabular-nums">
                  {currentIndex + 1} / {total}
                </span>
              </div>
              <div className="flex gap-2">
                {steps.map((step, index) => {
                  const state = stepState(index, currentIndex);
                  return (
                    <span
                      key={step.id}
                      data-testid={`step-segment-${step.id}`}
                      data-state={state}
                      className={cn(
                        'h-1 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none',
                        state === 'upcoming'
                          ? 'bg-background-border'
                          : 'bg-brand-500'
                      )}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/*
          Keyed by step so each page re-mounts with a short enter animation:
          the whole page fades from 55% to 100% in 140ms, with no movement
          (Bonny 12/09 prototype, #1015); skipped for users who prefer reduced
          motion. STEP_CONTENT_ATTRIBUTE (data-step-content) still marks it for
          getAncestorTranslateY (src/lib/ui/scrollBelowHeader.ts), which has
          no slide-in to subtract any more but stays safe if one comes back.
          The 42rem column is centred in the card, as in the prototype.
        */}
        <div
          key={current?.id}
          data-testid="step-form-page"
          {...{ [STEP_CONTENT_ATTRIBUTE]: '' }}
          className="motion-safe:animate-step-crossfade mx-auto w-full max-w-2xl pt-8"
        >
          {greeting && (
            <p className="text-brand-700 mb-1 text-center text-sm font-medium">
              {greeting}
            </p>
          )}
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
