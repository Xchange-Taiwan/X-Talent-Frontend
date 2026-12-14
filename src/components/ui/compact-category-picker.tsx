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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

/** Tailwind `sm` and below: the mentor onboarding picker is a bottom sheet. */
const MENTOR_ONBOARDING_SHEET_QUERY = '(max-width: 639.98px)';

/**
 * Footer of the mentor onboarding picker (Bonny's mentor step-3 prototype,
 * #1021): 「已選 N 項，最多 10 項」, with the way out added at the limit.
 */
export const onboardingLimitHelperText = (
  selected: number,
  max: number
): string =>
  selected >= max
    ? `已選 ${selected} 項，最多 ${max} 項；請先移除其他項目。`
    : `已選 ${selected} 項，最多 ${max} 項`;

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
  /**
   * Count line under the add button. Defaults to 「已選 N / 10」 for `default`
   * and `editor`, and to none for `onboarding` / `mentor-onboarding`, whose
   * step puts the count after the field label or in the step heading (#1021).
   */
  countText?: string;
  disabled?: boolean;
  className?: string;
  /**
   * `editor`: Design Hub profile-editor metrics (#1007): 40px chips with
   * 400 weight, a 44px add button 16px below them, and the count on its own
   * row under the button. `default` keeps the multi-step wizard look.
   * `onboarding`: Bonny's mentee step-4 prototype (#1021): 36px / 13px
   * chips 10px apart, a 44px add button 18px below them; no count line.
   * `mentor-onboarding`: Bonny's mentor step-3 prototype (#1021): 38px chips
   * 8px apart, a 44px add button 16px below them, and an onboarding picker:
   * an anchored popover (360px, groups expanded, footer 「已選 N 項，最多 10
   * 項」, flips above the button when there is no room below) from 640px up,
   * a bottom sheet with 完成選擇 and × below that; no count line. The profile
   * editor never uses it.
   */
  variant?: 'default' | 'editor' | 'onboarding' | 'mentor-onboarding';
  /**
   * `popover` (default): the anchored searchable popover, as in the profile
   * editor. `dialog`: the centered dialog with 完成 and ×, used by the
   * onboarding wizards only (#1021).
   */
  presentation?: 'popover' | 'dialog';
  /** Title of the dialog; defaults to `addLabel` with 「新增」 swapped for 「選擇」. */
  dialogTitle?: string;
  /**
   * Accessible name / sheet title of the `mentor-onboarding` picker, e.g.
   * 「搜尋並選擇服務」. Defaults to `addLabel` with 「新增」 replaced by
   * 「搜尋並選擇」.
   */
  pickerTitle?: string;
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
  pickerTitle,
}: CompactCategoryPickerProps): React.ReactElement {
  const isEditor = variant === 'editor';
  const isOnboarding = variant === 'onboarding';
  const isMentorOnboarding = variant === 'mentor-onboarding';
  const [open, setOpen] = useState(false);
  const isSheet = useMediaQuery(MENTOR_ONBOARDING_SHEET_QUERY);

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
  const popoverContentRef = useRef<HTMLDivElement | null>(null);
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

  // Fallback when no `pickerTitle` is given: 「新增服務」 -> 「搜尋並選擇服務」,
  // the prototype's name for the picker.
  const mentorPickerTitle =
    pickerTitle ?? `搜尋並選擇${addLabel.replace(/^新增/, '')}`;

  const resolvedCountText =
    countText ??
    (isOnboarding || isMentorOnboarding
      ? ''
      : `已選 ${value.length} / ${maxSelected}`);

  const addButton = (
    <Button
      ref={addButtonRef}
      type="button"
      variant="outline"
      disabled={disabled}
      className={cn(
        FOCUS_RING_NO_OFFSET_CLASSES,
        'border-background-border bg-background-white text-text-primary hover:bg-background-bottom text-sm font-medium',
        isOnboarding && 'h-11 rounded-2xl px-4',
        isMentorOnboarding && 'h-11 rounded-2xl px-3',
        !isOnboarding && !isMentorOnboarding && 'rounded-md',
        // Editor: 48px on mobile, 44px from md (Design Hub, #1010).
        isEditor && 'h-12 self-start px-3 md:h-11',
        !isEditor &&
          !isOnboarding &&
          !isMentorOnboarding &&
          'min-h-[42px] px-3.5'
      )}
    >
      <Plus
        className={cn(
          'size-4',
          isOnboarding || isMentorOnboarding ? 'mr-2' : 'mr-1.5'
        )}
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
        isMentorOnboarding && 'flex flex-col items-start gap-4',
        !isEditor && !isOnboarding && !isMentorOnboarding && 'space-y-2.5',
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
            isMentorOnboarding && '-m-0.5',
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
                {/* Mentor prototype: 0.05em tracking, the trailing space pulled back. */}
                <span
                  className={cn(
                    isMentorOnboarding && 'mr-[-0.05em] tracking-[0.05em]'
                  )}
                >
                  {label}
                </span>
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
          isEditor || isOnboarding || isMentorOnboarding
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
        ) : isMentorOnboarding ? (
          <>
            {/*
              The popover stays mounted and is only kept closed on phones, so the
              trigger is never remounted when the breakpoint resolves after
              hydration (same pattern as SearchableSelect).
            */}
            <Popover open={open && !isSheet} onOpenChange={setOpen}>
              <PopoverTrigger asChild>{addButton}</PopoverTrigger>
              <PopoverContent
                align="start"
                sideOffset={8}
                collisionPadding={16}
                aria-label={mentorPickerTitle}
                data-testid="onboarding-picker-popover"
                // Prototype: 360px, hairline border, 8px radius, its own soft
                // shadow, and a height capped to the room left beside the button
                // so a flipped list never runs off the screen. It is portalled to
                // <body>, so the wizard card's overflow never clips it.
                className="shadow-onboarding-popover border-background-border bg-background-white max-h-[var(--radix-popover-content-available-height)] w-[min(360px,calc(100vw-32px))] overflow-auto rounded-lg border p-0"
                // Focus starts on the panel, not in the search box: no ring
                // on open (prototype); the first Tab reaches the search box,
                // and Esc closes from anywhere inside.
                ref={popoverContentRef}
                onOpenAutoFocus={(event) => {
                  event.preventDefault();
                  popoverContentRef.current?.focus({ preventScroll: true });
                }}
              >
                <CategoryMultiSelect
                  categories={categories}
                  flat={flat}
                  value={value}
                  onChange={handleSelectChange}
                  maxSelected={maxSelected}
                  singleSelect={singleSelect}
                  searchPlaceholder={searchPlaceholder}
                  limitHelperText={onboardingLimitHelperText}
                  defaultExpanded
                  disabled={disabled}
                  // The panel carries the border and radius; 40px search box.
                  density="compact"
                  className="rounded-lg border-0"
                />
              </PopoverContent>
            </Popover>
            {isSheet && (
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent
                  side="bottom"
                  showPrimitiveClose
                  data-testid="onboarding-picker-sheet"
                  className="flex max-h-[calc(100%-32px)] flex-col gap-4 rounded-t-2xl"
                  // Focus starts on the sheet itself, so the phone keyboard does
                  // not pop up over the list.
                  onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    (event.currentTarget as HTMLElement | null)?.focus?.();
                  }}
                  // Focus goes back to 新增 (there is no SheetTrigger to return to).
                  onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    addButtonRef.current?.focus();
                  }}
                >
                  <SheetTitle className="pr-8 text-xl leading-7 font-medium">
                    {mentorPickerTitle}
                  </SheetTitle>
                  <SheetDescription className="sr-only">
                    可搜尋，最多選 {maxSelected} 項，選取後會立即套用。
                  </SheetDescription>
                  <div className="min-h-0 overflow-y-auto">
                    <CategoryMultiSelect
                      categories={categories}
                      flat={flat}
                      value={value}
                      onChange={handleSelectChange}
                      maxSelected={maxSelected}
                      singleSelect={singleSelect}
                      searchPlaceholder={searchPlaceholder}
                      limitHelperText={onboardingLimitHelperText}
                      defaultExpanded
                      disabled={disabled}
                      // 44px search box and rows, no outer border: the sheet is
                      // the container (prototype, 390px).
                      density="touch"
                      className="border-0"
                    />
                  </div>
                  <SheetClose asChild>
                    <Button type="button" className="w-full">
                      完成選擇
                    </Button>
                  </SheetClose>
                </SheetContent>
              </Sheet>
            )}
          </>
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
