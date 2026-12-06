'use client';

import * as React from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import type { Category } from '@/types/category';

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
 * Metrics follow Bonny's mentee step-3 prototype: 44px rows, 16px radius,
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
    if (selectedSet.has(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
      return;
    }
    if (limitReached) return;
    onChange([...value, optionValue]);
  };

  if (groups.length === 0) {
    return (
      <p className="text-text-tertiary py-6 text-center text-sm">{emptyText}</p>
    );
  }

  return (
    <div
      data-testid="inline-category-checklist"
      className={cn(
        // Phones: about half the screen, so the card's buttons stay visible
        // under the list at 390 × 844. Wider screens: up to 520px.
        'max-h-[50vh] overflow-y-auto overscroll-contain sm:max-h-[min(56vh,520px)]',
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
                className="text-text-secondary border-background-border mb-2 border-b pb-2 text-sm leading-5 font-medium"
              >
                {category.label}
              </p>
              <ul className="space-y-0.5">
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
                          disabled && 'cursor-not-allowed opacity-50'
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={disabled}
                          onCheckedChange={() => toggle(option.value)}
                          aria-invalid={invalid || undefined}
                          aria-describedby={describedBy}
                          className="border-text-disable data-[state=checked]:border-brand-500 data-[state=checked]:text-background-white size-[18px] rounded"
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
