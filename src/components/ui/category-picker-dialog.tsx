'use client';

import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  type Category,
  CategoryMultiSelect,
} from '@/components/ui/category-multi-select';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface CategoryPickerDialogProps {
  /** The button that opens the dialog (rendered as the dialog trigger). */
  trigger: React.ReactElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dialog title, e.g. 「選擇技能」. */
  title: string;
  categories: Category[];
  value: string[];
  onChange: (next: string[]) => void;
  maxSelected?: number;
  flat?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
}

/** Shown under the list only once the limit is reached; empty otherwise. */
const limitReachedText = (selected: number, max: number): string =>
  selected >= max ? `已達上限 ${max} 項，取消其他項目以繼續選擇` : '';

/**
 * Centered dialog picker for the onboarding wizards (Bonny 12/09 prototype,
 * #1021): title with a live 「已選 N / 10」, the searchable list with every
 * group expanded and a per-group count, 「完成」 bottom right and × top right.
 * Selections apply live, exactly like the popover picker, so 「完成」, × and
 * Esc all just close the dialog and keep what is checked. The profile editor
 * keeps the anchored popover (CompactCategoryPicker `presentation="popover"`).
 *
 * Radix traps focus inside, closes on Esc, returns focus to the trigger and
 * starts on the search box (the first focusable element).
 */
export function CategoryPickerDialog({
  trigger,
  open,
  onOpenChange,
  title,
  categories,
  value,
  onChange,
  maxSelected = 10,
  flat = false,
  searchPlaceholder = '搜尋',
  disabled = false,
}: CategoryPickerDialogProps): React.ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        data-testid="category-picker-dialog"
        className={cn(
          // 520px wide, 16px radius, 28px padding and 24px between parts on
          // phones too (the shared dialog only rounds from `sm` up); the
          // prototype's soft blue-grey shadow.
          'shadow-onboarding-picker-dialog w-[calc(100%-32px)] max-w-[520px] gap-6 rounded-2xl p-7 sm:rounded-2xl'
        )}
      >
        <DialogHeader className="space-y-0 text-left">
          <DialogTitle className="flex flex-wrap items-baseline gap-x-2 text-xl leading-5 font-medium">
            {title}
            <span
              aria-live="polite"
              aria-atomic="true"
              className="text-text-tertiary text-xs leading-[18px] font-normal tracking-normal tabular-nums"
            >
              已選 {value.length} / {maxSelected}
            </span>
          </DialogTitle>
        </DialogHeader>
        <DialogDescription className="sr-only">
          可搜尋，最多選 {maxSelected} 項，選取後會立即套用。
        </DialogDescription>

        <CategoryMultiSelect
          categories={categories}
          flat={flat}
          value={value}
          onChange={onChange}
          maxSelected={maxSelected}
          searchPlaceholder={searchPlaceholder}
          limitHelperText={limitReachedText}
          // Prototype: 40px search box, placeholder at 0.02em tracking.
          density="compact"
          searchInputClassName="placeholder:tracking-[0.02em]"
          defaultExpanded
          disabled={disabled}
        />

        <div className="flex justify-end">
          <DialogClose asChild>
            <Button type="button" className="min-w-[76px]">
              完成
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
