'use client';

import { Loader2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { type AnalyticsFeature, trackButtonClick } from '@/lib/analytics';
import {
  revealBelowHeader,
  STEP_FORM_CARD_ATTRIBUTE,
  STEP_FORM_SCROLL_ATTRIBUTE,
} from '@/lib/ui/scrollBelowHeader';
import { cn } from '@/lib/utils';

import { StepFormScrollRail } from './StepFormScrollRail';
import { STEP_HEADING_SELECTOR } from './StepHeading';
import { StepProgress, type StepProgressStep } from './StepProgress';

export type StepFormShellStep = StepProgressStep;

/**
 * Who the 上一步 / 下一步 clicks belong to (X-Tracker #1032). The caller
 * passes its own form id, so the shared shell hard-codes no form.
 */
export interface StepFormShellAnalytics {
  formId: string;
  feature: AnalyticsFeature;
}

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
   * a left-aligned question with an inline counter (#1021). Neither `greeting`
   * nor the step `title` is rendered while it is set. It must contain an
   * element with `data-step-heading` (use `StepHeading`): that element takes
   * focus on a step change. Without one, focus is not moved and development
   * builds log a warning.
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
  /**
   * Size of 上一步 / 下一步. `default` is 44px high with 14px text. `large`
   * (opt-in) switches to 48px high with 16px text while the card is narrower
   * than 48rem, as in the mentor prototype's phone layout; wide cards stay
   * 44px / 14px. The mentee prototype keeps 44px / 14px everywhere.
   */
  actionSize?: 'default' | 'large';
  /**
   * When set, 上一步 sends `onboarding_step_prev_click` and 下一步 / 完成
   * sends `onboarding_step_next_click`, each with the 1-based `step` the user
   * is on and `form_id`. Disabled buttons send nothing.
   */
  analytics?: StepFormShellAnalytics;
  className?: string;
}

/** Extra button classes per `actionSize`; `@max-3xl` is the card container (< 48rem). */
const ACTION_SIZE_CLASSES = {
  default: '',
  large: '@max-3xl:h-12 @max-3xl:text-base',
} as const;

/**
 * Size of the fixed-height card (#1020, measured on Bonny's prototype). The
 * card sits at least `--step-edge` (92px: 5.75rem, kept below the fixed header
 * + banner) from the top and bottom of the screen, 38rem (608px) at most and
 * 18rem at least; on screens up to 32rem (512px) tall the edge is 80px and the
 * minimum 12rem. `--step-inset` is the card's side padding.
 */
const CARD_FRAME_CLASSES = cn(
  '[--step-inset:clamp(24px,5.5vw,48px)]',
  '[--step-edge:max(5.75rem,calc(var(--header-height)_+_var(--banner-height,0px)_+_1rem))]',
  '[--step-card-height:clamp(18rem,calc(100dvh_-_2_*_var(--step-edge)),38rem)]',
  '[@media(max-height:32rem)]:[--step-edge:max(5rem,calc(var(--header-height)_+_var(--banner-height,0px)_+_0.5rem))]',
  '[@media(max-height:32rem)]:[--step-card-height:max(12rem,calc(100dvh_-_2_*_var(--step-edge)))]'
);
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
  actionSize = 'default',
  analytics,
  className,
}: StepFormShellProps) {
  const total = steps.length;
  const current = steps[currentIndex];
  const isLast = currentIndex === total - 1;
  const cardRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // Sent through the helper so `step` stays a number, like
  // onboarding_step_viewed (a data-analytics attribute would make it a
  // string). Analytics must never block moving between steps.
  const trackStepClick = (
    buttonId: 'onboarding_step_prev_click' | 'onboarding_step_next_click'
  ) => {
    if (!analytics) return;
    try {
      trackButtonClick({
        buttonId,
        feature: analytics.feature,
        location: 'onboarding',
        metadata: { step: currentIndex + 1, form_id: analytics.formId },
      });
    } catch {
      // A failing GA4 / Clarity call must not stop 上一步 / 下一步.
    }
  };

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
    // The card's scroll area is shared by all steps: start each page at its top.
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (skipStepReveal) return;
    revealBelowHeader(cardRef.current);
    const headingTarget =
      headingRef.current ??
      cardRef.current?.querySelector<HTMLElement>(STEP_HEADING_SELECTOR);
    if (!headingTarget && heading && process.env.NODE_ENV !== 'production') {
      console.warn(
        'StepFormShell: `heading` has no [data-step-heading] element (use StepHeading), so focus cannot move to the new step title.'
      );
    }
    headingTarget?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run per step change only
  }, [currentIndex]);

  return (
    <section
      className={cn(
        // The page is exactly one screen tall: the section fills what the
        // fixed header (+ banner) and the one-line footer leave, and centres
        // the card in it (#1020). 8px of air stays above and below when the
        // card is taller than that (very short screens). The footer height is
        // `--onboarding-footer-height` in styles/global.css (OnboardingFooter
        // uses the same variable): keep the two in step.
        'mx-auto flex min-h-[calc(100dvh_-_var(--header-height)_-_var(--banner-height,0px)_-_var(--onboarding-footer-height))] w-full items-center justify-center px-5 py-2',
        className
      )}
    >
      <div
        ref={cardRef}
        data-testid="step-form-card"
        {...{ [STEP_FORM_CARD_ATTRIBUTE]: '' }}
        // Fixed-height card, the same for every step (Bonny prototype, #1020):
        // 608px (38rem) at most, shrinking on short screens, with the content
        // scrolling inside it. Width (#1015): 928px max, 1px border, 16px
        // radius, 24px side padding on mobile growing to 48px. `@container`
        // makes the card the size container for StepProgress and the button
        // row: they switch by the card's content width (>= 48rem), like the
        // prototype, not by the viewport.
        className={cn(
          'bg-background-white border-background-border shadow-onboarding-card @container mx-auto h-[var(--step-card-height)] w-full max-w-[58rem] rounded-2xl border px-[var(--step-inset)]',
          CARD_FRAME_CLASSES
        )}
      >
        <div
          data-testid="step-form-frame"
          className="grid h-full grid-rows-[var(--step-rail)_minmax(0,1fr)_var(--step-rail)] [--step-rail:72px] @3xl:[--step-rail:84px] [@media(max-height:32rem)]:[--step-rail:48px] [@media(max-height:32rem)]:@3xl:[--step-rail:48px]"
        >
          <StepProgress steps={steps} currentIndex={currentIndex} />

          {/*
            Only this region scrolls: the progress bar above and the buttons
            below stay put. The wrapper bleeds out to the card edge (so the
            scroll rail sits on the card border, not inside the padding) and
            the content gets the same inset back, so the 2px focus rings of
            fields at the edge of the 42rem column are never cut. As in the
            prototype's `.onboarding-frame-scroll` the native scrollbar is
            hidden at every width and takes no gutter (the 42rem column stays
            centred, fields do not move); StepFormScrollRail draws the thin
            rail instead while the content overflows. Short pages are centred
            vertically (`my-auto`); long ones scroll with 16px of air above
            and below. The scroll area is "relative" so it is the containing
            block of absolutely positioned bits inside (e.g. Radix's hidden
            checkbox inputs), which are then clipped with the content instead
            of stretching the page.
          */}
          <div
            data-testid="step-form-scroll-area"
            className="relative mx-[calc(var(--step-inset)_*_-1)] min-h-0"
          >
            <div
              ref={scrollRef}
              data-testid="step-form-scroll"
              {...{ [STEP_FORM_SCROLL_ATTRIBUTE]: '' }}
              className="relative h-full scroll-py-3 [scrollbar-width:none] overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:hidden"
            >
              <div className="flex min-h-full flex-col px-[var(--step-inset)]">
                {/*
                Keyed by step so each page re-mounts with a short enter
                animation: the whole page fades from 55% to 100% in 140ms, with
                no movement (Bonny 12/09 prototype, #1015); skipped for users
                who prefer reduced motion. The 42rem column is centred in the
                card, as in the prototype.
              */}
                <div
                  key={current?.id}
                  data-testid="step-form-page"
                  className="motion-safe:animate-step-crossfade mx-auto my-auto w-full max-w-2xl py-4"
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
              </div>
            </div>
            <StepFormScrollRail scrollRef={scrollRef} />
          </div>

          <div
            data-testid="step-form-actions"
            className="border-background-border flex items-center justify-between gap-3 border-t @3xl:justify-end"
          >
            {showPrev && (
              <Button
                type="button"
                variant="ghost"
                // Height, 16px radius and the single no-offset focus ring come
                // from the shared Button (#1010). 82px wide with the 20px
                // padding, as in the prototype.
                className={cn(
                  'text-text-primary min-w-[76px] shrink-0 px-5 font-medium',
                  ACTION_SIZE_CLASSES[actionSize]
                )}
                onClick={() => {
                  trackStepClick('onboarding_step_prev_click');
                  onPrev();
                }}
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
                // Narrow like 上一步 (76px minimum), both pushed to the right
                // from a 48rem card up; on a narrow card they sit at the two
                // ends of the row.
                'min-w-[76px] shrink-0 px-5 whitespace-nowrap',
                ACTION_SIZE_CLASSES[actionSize],
                // Alone in the row: always at the right end.
                !showPrev && 'ml-auto'
              )}
              onClick={() => {
                trackStepClick('onboarding_step_next_click');
                onNext();
              }}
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
      </div>
    </section>
  );
}
