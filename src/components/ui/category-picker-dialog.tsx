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
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useMediaQuery } from '@/hooks/useMediaQuery';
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
  /** Shown when the search matches nothing. */
  emptyText?: string;
  disabled?: boolean;
}

/** Shown under the list only once the limit is reached; empty otherwise. */
const limitReachedText = (selected: number, max: number): string =>
  selected >= max ? `已達上限 ${max} 項，取消其他項目以繼續選擇` : '';

/** Below Tailwind `sm`, where the `max-sm:` classes make this a sheet. */
const SHEET_QUERY = '(max-width: 639.98px)';

/** Page left visible above the sheet while the on-screen keyboard is up, in px. */
const SHEET_TOP_GAP = 12;

/**
 * The shared dialog's × is a bare 16px icon. Design Hub: an 18px icon in a 40px
 * round button, 44px on phones, level with the title. It is the only direct
 * child button of the dialog (「完成」 sits in its own row).
 */
const CLOSE_BUTTON_CLASSES = cn(
  '[&>button]:text-text-secondary [&>button]:hover:bg-background-bottom [&>button]:flex [&>button]:size-10 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:bg-transparent [&>button]:opacity-100',
  'max-sm:[&>button]:top-[15px] max-sm:[&>button]:right-2.5 max-sm:[&>button]:size-11',
  '[&>button>svg]:size-[18px]'
);

/**
 * The skill / topic / service picker of both onboarding wizards (#1021,
 * #1069): title with a live 「已選 N / 10」, the searchable list with every
 * group expanded and a per-group count, 「完成」 and ×. Centered on tablet and
 * desktop, a bottom sheet on phones. The height is fixed and only the options
 * scroll, so the search box and 「完成」 stay in place while searching.
 * Selections apply live, so 「完成」, × and Esc all just close it and keep what
 * is checked. The profile editor keeps its anchored popover.
 *
 * Radix traps focus inside, closes on Esc and returns focus to the trigger.
 * Focus starts on the search box, or on the sheet itself on phones so the
 * keyboard stays down. When the keyboard does open (searching), the sheet sits
 * on top of it and shrinks to fit, so 「完成」 is never hidden behind it.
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
  emptyText,
  disabled = false,
}: CategoryPickerDialogProps): React.ReactElement {
  const isSheet = useMediaQuery(SHEET_QUERY);
  const { inset, viewportHeight } = useKeyboardInset(open && isSheet);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        data-testid="category-picker-dialog"
        className={cn(
          'shadow-onboarding-picker-dialog flex h-[min(584px,calc(100dvh-32px))] max-w-[520px] flex-col gap-5 overflow-hidden rounded-2xl p-7',
          'max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:h-[min(74dvh,660px)] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0',
          'max-sm:gap-4 max-sm:rounded-t-[20px] max-sm:rounded-b-none max-sm:border-0 max-sm:px-5 max-sm:pt-[22px] max-sm:pb-[max(20px,env(safe-area-inset-bottom))]',
          'max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:zoom-in-100',
          // Replaces the shared 90dvh cap, which would cut the heights above.
          'max-h-[calc(100dvh-24px)] max-sm:max-h-[calc(100dvh-12px)]',
          // Short screens (a phone on its side): give the options the room.
          '[@media(max-height:520px)]:h-[calc(100dvh-16px)] [@media(max-height:520px)]:gap-2.5 [@media(max-height:520px)]:py-3 [@media(max-height:520px)]:[&>button]:top-1',
          // The sheet itself takes focus on phones; it is not a control, so no ring.
          'focus:outline-none',
          CLOSE_BUTTON_CLASSES
        )}
        style={
          isSheet && inset > 0
            ? { bottom: inset, maxHeight: viewportHeight - SHEET_TOP_GAP }
            : undefined
        }
        onOpenAutoFocus={(event) => {
          if (!isSheet) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <DialogHeader className="space-y-0 text-left">
          <DialogTitle className="flex flex-wrap items-baseline gap-x-2 pr-10 text-xl leading-7 font-medium tracking-[0.02em]">
            {title}
            <span
              aria-live="polite"
              aria-atomic="true"
              className="text-text-secondary text-sm leading-5 font-normal tracking-normal tabular-nums"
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
          emptyText={emptyText}
          limitHelperText={limitReachedText}
          // 40px search box and rows, 44px on phones.
          density="responsive"
          className="min-h-0 flex-1 overflow-hidden"
          listClassName="min-h-0 flex-1"
          searchInputClassName="placeholder:tracking-[0.02em]"
          defaultExpanded
          disabled={disabled}
        />

        <div className="flex justify-end">
          <DialogClose asChild>
            <Button
              type="button"
              className="min-w-[76px] max-sm:h-12 max-sm:w-full max-sm:text-base"
            >
              完成
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
