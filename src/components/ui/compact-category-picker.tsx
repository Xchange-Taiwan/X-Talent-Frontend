'use client';

import { Plus, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  type Category,
  CategoryMultiSelect,
} from '@/components/ui/category-multi-select';
import { CategoryPickerDialog } from '@/components/ui/category-picker-dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

export interface CompactCategoryPickerProps {
  categories: Category[];
  value: string[];
  onChange: (next: string[]) => void;
  addLabel: string;
  maxSelected?: number;
  singleSelect?: boolean;
  flat?: boolean;
  searchPlaceholder?: string;
  limitHelperText?: (selected: number, max: number) => string;
  countText?: string;
  disabled?: boolean;
  className?: string;
  /**
   * `editor`: Design Hub profile-editor metrics (#1007): 40px chips with
   * 400 weight, a 44px add button 16px below them, and the count on its own
   * row under the button. `default` keeps the multi-step wizard look.
   * `onboarding`: Bonny's mentee step-4 prototype (#1021): 36px / 13px
   * chips 10px apart, a 44px add button 18px below them; the count is shown
   * only when `countText` is given (the caller puts it after the field label).
   */
  variant?: 'default' | 'editor' | 'onboarding';
  /**
   * `popover` (default): the anchored searchable popover, as in the profile
   * editor. `dialog`: the centered dialog with 完成 and ×, used by the
   * onboarding wizards only (#1021).
   */
  presentation?: 'popover' | 'dialog';
  /** Title of the dialog; defaults to `addLabel` with 「新增」 swapped for 「選擇」. */
  dialogTitle?: string;
}

export function CompactCategoryPicker({
  categories,
  value,
  onChange,
  addLabel,
  maxSelected = 10,
  singleSelect = false,
  flat = false,
  searchPlaceholder = '搜尋',
  limitHelperText,
  countText,
  disabled = false,
  className,
  variant = 'default',
  presentation = 'popover',
  dialogTitle,
}: CompactCategoryPickerProps): React.ReactElement {
  const isEditor = variant === 'editor';
  const isOnboarding = variant === 'onboarding';
  const [open, setOpen] = useState(false);

  const labelByValue = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      for (const opt of cat.options) {
        map.set(opt.value, opt.label);
      }
    }
    return map;
  }, [categories]);

  // Deleting a chip removes the focused × button; keep keyboard focus in
  // the picker instead of dropping it to <body> (#1007 QA): the next chip's
  // ×, else the previous one, else the add button. Focus only, no styling.
  const chipListRef = useRef<HTMLUListElement | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusRef = useRef<{ code: string; index: number } | null>(null);

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    // The parent kept the chip: leave focus where it is.
    if (value.includes(pending.code)) return;
    const deleteButtons = Array.from(
      chipListRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-chip-delete]'
      ) ?? []
    );
    const next =
      deleteButtons[pending.index] ??
      deleteButtons[pending.index - 1] ??
      addButtonRef.current;
    next?.focus();
  }, [value]);

  const handleRemove = (target: string) => {
    if (disabled) return;
    pendingFocusRef.current = { code: target, index: value.indexOf(target) };
    onChange(value.filter((item) => item !== target));
  };

  const handleSelectChange = (next: string[]) => {
    const prevLen = value.length;
    onChange(next);
    if (singleSelect && next.length === 1 && prevLen <= 1) {
      setOpen(false);
    }
  };

  const resolvedCountText =
    countText !== undefined
      ? countText
      : `已選 ${value.length} / ${maxSelected}`;

  const addButton = (
    <Button
      ref={addButtonRef}
      type="button"
      variant="outline"
      disabled={disabled}
      className={cn(
        FOCUS_RING_NO_OFFSET_CLASSES,
        'border-background-border bg-background-white text-text-primary hover:bg-background-bottom text-sm font-medium',
        isOnboarding ? 'h-11 rounded-2xl px-4' : 'rounded-md',
        // Editor: 48px on mobile, 44px from md (Design Hub, #1010).
        isEditor && 'h-12 self-start px-3 md:h-11',
        !isEditor && !isOnboarding && 'min-h-[42px] px-3.5'
      )}
    >
      <Plus
        className={cn('size-4', isOnboarding ? 'mr-2' : 'mr-1.5')}
        aria-hidden="true"
      />
      {addLabel}
    </Button>
  );

  return (
    <div
      className={cn(
        // Editor: flex gap, not space-y, because the chip list cancels its 2px
        // focus-ring padding with a negative margin, which would eat a
        // space-y margin. The wizards keep the original spacing.
        isEditor && 'flex flex-col gap-4',
        isOnboarding && 'flex flex-col items-start gap-[18px]',
        !isEditor && !isOnboarding && 'space-y-2.5',
        className
      )}
    >
      {value.length > 0 && (
        <ul
          ref={chipListRef}
          aria-label="已選項目"
          className={cn(
            'flex flex-wrap items-center gap-2 p-0.5',
            isEditor && '-m-0.5',
            isOnboarding && '-m-0.5 gap-2.5'
          )}
        >
          {value.map((code) => {
            const label = labelByValue.get(code) ?? code;
            return (
              <li
                key={code}
                className={cn(
                  'bg-brand-100 text-brand-700 inline-flex items-center gap-1 text-sm',
                  isEditor &&
                    'min-h-10 rounded-3xl py-1.5 pr-2 pl-4 font-normal',
                  isOnboarding &&
                    'text-13 min-h-9 rounded-full py-1 pr-2.5 pl-3.5 leading-[22px] font-normal tracking-[0.05em]',
                  !isEditor &&
                    !isOnboarding &&
                    'min-h-[38px] rounded-full py-1 pr-1.5 pl-4 font-medium'
                )}
              >
                <span>{label}</span>
                <button
                  type="button"
                  data-chip-delete
                  disabled={disabled}
                  aria-label={`刪除${label}`}
                  onClick={() => handleRemove(code)}
                  className={cn(
                    FOCUS_RING_NO_OFFSET_CLASSES,
                    'text-brand-700 hover:bg-brand-200/70 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-50'
                  )}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div
        className={cn(
          isEditor || isOnboarding
            ? 'flex flex-col'
            : 'flex flex-wrap items-center justify-between gap-3'
        )}
      >
        {presentation === 'dialog' ? (
          <CategoryPickerDialog
            trigger={addButton}
            open={open}
            onOpenChange={setOpen}
            title={dialogTitle ?? addLabel.replace(/^新增/, '選擇')}
            categories={categories}
            flat={flat}
            value={value}
            onChange={handleSelectChange}
            maxSelected={maxSelected}
            searchPlaceholder={searchPlaceholder}
            disabled={disabled}
          />
        ) : (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>{addButton}</PopoverTrigger>
            <PopoverContent
              align="start"
              sideOffset={6}
              className="w-[min(360px,calc(100vw-32px))] border-0 bg-transparent p-0 shadow-lg"
            >
              <CategoryMultiSelect
                categories={categories}
                flat={flat}
                value={value}
                onChange={handleSelectChange}
                maxSelected={maxSelected}
                singleSelect={singleSelect}
                searchPlaceholder={searchPlaceholder}
                limitHelperText={limitHelperText}
                disabled={disabled}
              />
            </PopoverContent>
          </Popover>
        )}

        {resolvedCountText && (
          <p
            className={cn(
              'text-xs tabular-nums',
              isEditor
                ? 'text-text-secondary mt-2 text-right'
                : 'text-text-tertiary'
            )}
          >
            {resolvedCountText}
          </p>
        )}
      </div>
    </div>
  );
}
