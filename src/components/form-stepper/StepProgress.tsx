'use client';

import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { StepMeta } from '@/types/stepMeta';

export interface StepProgressStep extends StepMeta {
  id: string;
  title: string;
}

type StepState = 'complete' | 'current' | 'upcoming';

function stepState(index: number, currentIndex: number): StepState {
  if (index < currentIndex) return 'complete';
  return index === currentIndex ? 'current' : 'upcoming';
}

function DesktopStepper({
  steps,
  currentIndex,
}: {
  steps: readonly StepProgressStep[];
  currentIndex: number;
}) {
  return (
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
              'flex min-w-0 items-center gap-2 text-sm leading-[21px] whitespace-nowrap',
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
            <span className="min-w-0 truncate">{step.label ?? step.title}</span>
          </li>
        );
      })}
    </ol>
  );
}

function CompactProgress({
  steps,
  currentIndex,
}: {
  steps: readonly StepProgressStep[];
  currentIndex: number;
}) {
  const current = steps[currentIndex];
  const CurrentIcon = current?.icon;
  return (
    <div data-testid="step-progress-compact" className="grid gap-3 @3xl:hidden">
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
          {currentIndex + 1} / {steps.length}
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
                state === 'upcoming' ? 'bg-background-border' : 'bg-brand-500'
              )}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * Progress rail at the top of the step card (Bonny 12/09 prototype, #1015).
 * It sits inside a `@container` (the card), so it shows the numbered stepper
 * when the card content is >= 48rem wide and the caption + thin segments
 * below that, not by viewport. One `role="progressbar"` wraps both so the
 * progress is exposed at every width. Its height is not set here: it fills
 * the first row of StepFormShell's frame grid, whose `--step-rail` is the one
 * place the rail height lives.
 */
export function StepProgress({
  steps,
  currentIndex,
}: {
  steps: readonly StepProgressStep[];
  currentIndex: number;
}) {
  const total = steps.length;
  const current = steps[currentIndex];
  return (
    <div
      data-testid="step-progress-rail"
      className="flex items-center self-stretch @3xl:border-b"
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
        <DesktopStepper steps={steps} currentIndex={currentIndex} />
        <CompactProgress steps={steps} currentIndex={currentIndex} />
      </div>
    </div>
  );
}
