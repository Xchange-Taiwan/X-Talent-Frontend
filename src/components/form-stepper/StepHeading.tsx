import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** How StepFormShell finds the step heading to focus on a step change. */
export const STEP_HEADING_SELECTOR = '[data-step-heading]';

export interface StepHeadingProps {
  /** Title text; it is the `<h2>`, so the counter is not part of its name. */
  title: string;
  /** Id of the `<h2>`, so a field group can be labelled by it. */
  id?: string;
  /** Red * after the title: the whole step is one required field. */
  required?: boolean;
  /** Inline after the title, e.g. the 「已選 N / 10」 counter. */
  aside?: ReactNode;
  /** One line under the title, e.g. 「可複選」. */
  subtitle?: string;
  className?: string;
}

/**
 * Left-aligned step heading of StepFormShell (Bonny mentee steps 3–4
 * prototype, #1021; every onboarding step since #1060): 22px (text-22) on
 * phones, 28px from a 48rem card, 500 weight, with an optional inline counter
 * and a subtitle under it. 24px (8px when a subtitle follows) separates it from
 * the fields. The shell moves focus to it when the step changes.
 */
export function StepHeading({
  title,
  id,
  required = false,
  aside,
  subtitle,
  className,
}: StepHeadingProps) {
  return (
    <div className={cn('mb-6', className)}>
      {/*
        No wrap: the counter stays on the title's line (prototype: 207px title
        + 8px gap + 57px counter in 301px). A title too long for the line wraps
        inside the h2 (`min-w-0`); the aside never shrinks or wraps, so it is
        never dropped below the title.
      */}
      <div className="flex items-baseline gap-x-2 [&>:not(h2)]:shrink-0 [&>:not(h2)]:whitespace-nowrap">
        <h2
          id={id}
          tabIndex={-1}
          data-step-heading=""
          className="text-text-primary text-22 @3xl:text-28 min-w-0 leading-[1.45] font-medium tracking-[0.045em] outline-none @3xl:leading-[1.5] @3xl:tracking-[0.035em]"
        >
          {title}
          {required && (
            <span
              className="text-status-error-default ml-0.5 text-base"
              aria-hidden="true"
            >
              *
            </span>
          )}
        </h2>
        {aside}
      </div>
      {subtitle && (
        <p className="text-text-secondary mt-2 text-sm leading-[21px]">
          {subtitle}
        </p>
      )}
    </div>
  );
}
