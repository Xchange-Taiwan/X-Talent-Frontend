'use client';

import * as React from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { revealWithinContainer } from '@/lib/ui/focusReveal';
import {
  FOCUS_RING_DELEGATED_CLASSES,
  FOCUS_WITHIN_RING_INSET_CLASSES,
} from '@/lib/ui/focusRing';
import { STEP_FORM_SCROLL_ATTRIBUTE } from '@/lib/ui/scrollBelowHeader';
import { cn } from '@/lib/utils';
import type { Category } from '@/types/category';

import { toggleLimitedSelection } from './category-selection';

function isOverflowingScroller(el: HTMLElement): boolean {
  const { overflowY } = getComputedStyle(el);
  return (
    (overflowY === 'auto' || overflowY === 'scroll') &&
    el.scrollHeight > el.clientHeight
  );
}

/**
 * The element that really scrolls the list's rows: the list itself when it
 * has a height cap and overflows, else the onboarding card's content area
 * (found by its `data-step-form-scroll` marker, #1020), else the nearest
 * scrolling ancestor that overflows. Falls back to the list, so a list that
 * fits keeps doing nothing.
 */
function findScroller(list: HTMLElement): HTMLElement {
  if (isOverflowingScroller(list)) return list;
  const stepFormScroll = list.closest<HTMLElement>(
    `[${STEP_FORM_SCROLL_ATTRIBUTE}]`
  );
  if (stepFormScroll) return stepFormScroll;
  for (
    let el: HTMLElement | null = list.parentElement;
    el && el !== document.body;
    el = el.parentElement
  ) {
    if (isOverflowingScroller(el)) return el;
  }
  return list;
}

/**
 * Scrolls only the scroller around the list (never the window) so the row
 * holding the focused checkbox is fully visible. Keyboard Tab does this
 * natively, but only far enough to show the small checkbox, not the whole
 * 44px row; and the step controller focuses the first invalid checkbox with
 * preventScroll, which would otherwise leave it out of view.
 */
function keepFocusedRowInView(list: HTMLElement, target: HTMLElement) {
  // The focus ring is drawn inset on the row, so the row's own box is all
  // that has to fit.
  const row = target.closest('li');
  if (row) revealWithinContainer(findScroller(list), row);
}

export interface InlineCategoryChecklistProps {
  categories: Category[];
  value: string[];
  onChange: (next: string[]) => void;
  /** Unchecked options are locked once this many are selected. */
  maxSelected?: number;
  /** Puts `aria-invalid` on every checkbox (field error shown nearby). */
  invalid?: boolean;
  /** Id of the error / help text, linked with `aria-describedby`. */
  describedBy?: string;
  emptyText?: string;
  className?: string;
}

/**
 * Every option listed on the page as a checkbox row, grouped under its
 * category heading (#996 / #1014, mentee onboarding 探索職位). Unlike
 * CompactCategoryPicker there is no button or popover: the groups sit in one
 * scrollable list — two columns from `sm` up, one on phones — so a long
 * catalog scrolls inside the list and the step's 上一步 / 下一步 stay in view.
 *
 * Metrics follow Bonny's mentee step-3 prototype: 44px rows with no gap, 4px
 * under each heading's divider, 16px radius,
 * 16px text; checked rows get a brand-50 fill and brand-700 text; group
 * headings are 14px / 500 in text-secondary over a 1px divider.
 */
export function InlineCategoryChecklist({
  categories,
  value,
  onChange,
  maxSelected = Number.POSITIVE_INFINITY,
  invalid = false,
  describedBy,
  emptyText = '目前沒有可選擇的項目',
  className,
}: InlineCategoryChecklistProps) {
  const baseId = React.useId();
  const selectedSet = React.useMemo(() => new Set(value), [value]);
  const limitReached = value.length >= maxSelected;
  const groups = categories.filter((category) => category.options.length > 0);

  const toggle = (optionValue: string) => {
    const next = toggleLimitedSelection(value, optionValue, maxSelected);
    if (next !== value) onChange(next);
  };

  if (groups.length === 0) {
    return (
      <p className="text-text-tertiary py-6 text-center text-sm">{emptyText}</p>
    );
  }

  return (
    <div
      data-testid="inline-category-checklist"
      onFocus={(event) =>
        keepFocusedRowInView(event.currentTarget, event.target as HTMLElement)
      }
      className={cn(
        // Callers set the height cap (max-h-*) through className, or drop the
        // scroller (overflow-visible overscroll-auto) when an ancestor
        // scrolls: a list that cannot scroll must not keep overscroll-contain
        // or it swallows the mouse wheel.
        'overflow-y-auto overscroll-contain',
        className
      )}
    >
      <div className="sm:columns-2 sm:gap-8">
        {groups.map((category) => {
          const headingId = `${baseId}-${category.key}`;
          return (
            <div
              key={category.key}
              role="group"
              aria-labelledby={headingId}
              className="mb-6 break-inside-avoid last:mb-0"
            >
              <p
                id={headingId}
                className="text-text-secondary border-background-border mb-1 border-b pb-2 text-sm leading-5 font-medium"
              >
                {category.label}
              </p>
              <ul>
                {category.options.map((option) => {
                  const checked = selectedSet.has(option.value);
                  const disabled = !checked && limitReached;
                  return (
                    <li key={option.value}>
                      <label
                        className={cn(
                          'text-text-primary flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-base leading-6 transition-colors',
                          checked && 'bg-brand-50 text-brand-700',
                          !checked && !disabled && 'hover:bg-background-bottom',
                          // Only the text dims here; the Checkbox dims itself
                          // (disabled:opacity-50), so the box is not faded twice.
                          disabled && 'text-text-disable cursor-not-allowed',
                          // Keyboard focus: one inset 2px brand-700 ring on the
                          // whole 44px row, as in the prototype; never clipped
                          // by the scrolling list.
                          FOCUS_WITHIN_RING_INSET_CLASSES
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={disabled}
                          onCheckedChange={() => toggle(option.value)}
                          aria-invalid={invalid || undefined}
                          aria-describedby={describedBy}
                          // The row draws the focus ring, so the box drops its own
                          // (no second ring or white offset gap).
                          className={cn(
                            'border-text-disable data-[state=checked]:border-brand-500 data-[state=checked]:text-background-white size-[18px] rounded',
                            FOCUS_RING_DELEGATED_CLASSES
                          )}
                        />
                        <span className="min-w-0 break-words">
                          {option.label}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
