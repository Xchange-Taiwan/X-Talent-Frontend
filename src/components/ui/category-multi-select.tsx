'use client';

import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import * as React from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_WITHIN_RING_NO_OFFSET_CLASSES,
} from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';
import type { Category, CategoryOption } from '@/types/category';

import { toggleLimitedSelection } from './category-selection';

export type { Category, CategoryOption } from '@/types/category';

export type CategoryMultiSelectDensity = 'default' | 'compact' | 'responsive';

/** Search box height per density; both heights are set so `md:h-11` cannot win. */
const SEARCH_INPUT_DENSITY_CLASSES: Record<CategoryMultiSelectDensity, string> =
  {
    default: '',
    compact: 'text-text-primary h-10 md:h-10',
    responsive: 'text-text-primary h-11 sm:h-10 md:h-10',
  };

export interface CategoryMultiSelectProps {
  categories: Category[];
  /**
   * When true, render all options as a single flat list without category
   * headers / collapse. Use for menus that don't have a parent grouping
   * (e.g. industry).
   */
  flat?: boolean;
  value: string[];
  onChange: (next: string[]) => void;
  maxSelected?: number;
  /**
   * When true, selecting a different option replaces the current selection
   * instead of disabling unselected options at `maxSelected === 1`.
   */
  singleSelect?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  /**
   * Footer line under the list. Return an empty string to render no footer
   * (the dialog picker shows its count in its own title instead, #1021).
   */
  limitHelperText?: (selected: number, max: number) => string;
  /**
   * Start with every category expanded (the onboarding dialog, #1021). The
   * default keeps them collapsed, as in the popover pickers.
   */
  defaultExpanded?: boolean;
  /**
   * Size of the search box and the option rows. `default`: the shared form
   * control (48px on phones, 44px from `md`). `compact`: a 40px search box at
   * every width. `responsive`: a 44px search box and 44px rows on phones,
   * 40px from `sm` (the onboarding picker dialog, #1069). `compact` and
   * `responsive` also use the primary text colour (#1021).
   */
  density?: CategoryMultiSelectDensity;
  /** Extra classes for the search `<input>`, e.g. a placeholder tracking. */
  searchInputClassName?: string;
  /** Extra classes for the scrolling option list, e.g. to lift its 320px cap. */
  listClassName?: string;
  className?: string;
  disabled?: boolean;
}

const defaultLimitHelper = (selected: number, max: number): string =>
  selected >= max
    ? `已選 ${selected} / ${max} — 取消其他項目以繼續選擇`
    : `已選 ${selected} / ${max}`;

function FlatList({
  options,
  selectedSet,
  limitReached,
  onToggle,
  emptyText,
  disabled = false,
  density = 'default',
}: {
  density?: CategoryMultiSelectDensity;
  options: CategoryOption[];
  selectedSet: Set<string>;
  limitReached: boolean;
  onToggle: (value: string) => void;
  emptyText: string;
  disabled?: boolean;
}): React.ReactElement {
  if (options.length === 0) {
    return (
      <div className="text-text-tertiary px-4 py-6 text-center text-sm">
        {emptyText}
      </div>
    );
  }
  return (
    <ul className="py-2">
      {options.map((opt) => {
        const checked = selectedSet.has(opt.value);
        const itemDisabled = disabled || (!checked && limitReached);
        return (
          <li key={opt.value}>
            <label
              className={cn(
                'flex cursor-pointer items-center gap-3 px-4 py-2',
                density === 'responsive' && 'min-h-11 sm:min-h-10',
                itemDisabled && 'cursor-not-allowed opacity-50',
                !itemDisabled && 'hover:bg-background-bottom'
              )}
            >
              <Checkbox
                checked={checked}
                disabled={itemDisabled}
                onCheckedChange={() => onToggle(opt.value)}
              />
              <span className="text-text-primary text-base">{opt.label}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export function CategoryMultiSelect({
  categories,
  flat = false,
  value,
  onChange,
  maxSelected = 10,
  singleSelect = false,
  searchPlaceholder = 'Search...',
  emptyText = '沒有符合的選項',
  limitHelperText = defaultLimitHelper,
  defaultExpanded = false,
  density = 'default',
  searchInputClassName,
  listClassName,
  className,
  disabled = false,
}: CategoryMultiSelectProps): React.ReactElement {
  const [query, setQuery] = React.useState('');
  // Only the categories the user has toggled; the rest follow `defaultExpanded`.
  const [manualOpen, setManualOpen] = React.useState<Record<string, boolean>>(
    {}
  );

  const trimmedQuery = query.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const filteredCategories = React.useMemo(() => {
    if (!isSearching) return categories;
    return categories
      .map((c) => ({
        ...c,
        options: c.options.filter(
          (o) =>
            o.label.toLowerCase().includes(trimmedQuery) ||
            c.label.toLowerCase().includes(trimmedQuery)
        ),
      }))
      .filter((c) => c.options.length > 0);
  }, [categories, trimmedQuery, isSearching]);

  const selectedSet = React.useMemo(() => new Set(value), [value]);
  const limitReached = !singleSelect && value.length >= maxSelected;

  const toggle = (optionValue: string): void => {
    if (disabled) return;
    if (selectedSet.has(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
      return;
    }
    if (singleSelect) {
      onChange([optionValue]);
      return;
    }
    const next = toggleLimitedSelection(value, optionValue, maxSelected);
    if (next !== value) onChange(next);
  };

  const isOpen = (key: string): boolean =>
    isSearching ? true : (manualOpen[key] ?? defaultExpanded);

  const toggleCategory = (key: string): void => {
    if (disabled) return;
    setManualOpen((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? defaultExpanded),
    }));
  };

  const helperText = limitHelperText(value.length, maxSelected);

  const countSelectedIn = (cat: Category): number =>
    cat.options.reduce((acc, o) => acc + (selectedSet.has(o.value) ? 1 : 0), 0);

  return (
    <div
      className={cn(
        'border-background-border bg-background-white flex flex-col rounded-xl border',
        className
      )}
    >
      <div className="border-background-border border-b p-3">
        <div
          className={cn(
            'border-background-border relative rounded-md border p-0.5 transition-shadow',
            FOCUS_WITHIN_RING_NO_OFFSET_CLASSES
          )}
        >
          <Search className="text-text-tertiary absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={disabled}
            placeholder={searchPlaceholder}
            className={cn(
              'border-0 pl-9 shadow-none focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none',
              SEARCH_INPUT_DENSITY_CLASSES[density],
              searchInputClassName
            )}
          />
        </div>
      </div>

      <div className={cn('max-h-80 overflow-y-auto', listClassName)}>
        {flat && (
          <FlatList
            options={filteredCategories.flatMap((c) => c.options)}
            selectedSet={selectedSet}
            limitReached={limitReached}
            onToggle={toggle}
            emptyText={emptyText}
            disabled={disabled}
            density={density}
          />
        )}

        {!flat && filteredCategories.length === 0 && (
          <div className="text-text-tertiary px-4 py-6 text-center text-sm">
            {emptyText}
          </div>
        )}

        {!flat &&
          filteredCategories.map((cat, idx) => {
            const open = isOpen(cat.key);
            const selectedCount = countSelectedIn(cat);
            const total = cat.options.length;
            const hasSelection = selectedCount > 0;

            return (
              <div
                key={cat.key}
                className={cn(idx !== 0 && 'border-background-border border-t')}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => toggleCategory(cat.key)}
                  disabled={isSearching || disabled}
                  className={cn(
                    'flex w-full items-center justify-between px-4 py-3 text-left',
                    // Inset: the scrolling list would clip a ring drawn outside.
                    density === 'responsive' &&
                      cn(
                        FOCUS_RING_NO_OFFSET_CLASSES,
                        'rounded-lg focus-visible:ring-inset'
                      ),
                    !isSearching && !disabled && 'hover:bg-background-bottom'
                  )}
                >
                  <span className="flex items-center gap-2">
                    {open ? (
                      <ChevronDown className="text-text-secondary size-4" />
                    ) : (
                      <ChevronRight className="text-text-secondary size-4" />
                    )}
                    <span className="text-text-primary text-base font-semibold">
                      {cat.label}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-sm tabular-nums',
                      hasSelection
                        ? 'bg-brand-100 text-brand-700'
                        : 'text-text-tertiary'
                    )}
                  >
                    {selectedCount} / {total}
                  </span>
                </button>

                {open && (
                  <ul className="pb-2">
                    {cat.options.map((opt) => {
                      const checked = selectedSet.has(opt.value);
                      const itemDisabled =
                        disabled || (!checked && limitReached);
                      return (
                        <li key={opt.value}>
                          <label
                            className={cn(
                              'flex cursor-pointer items-center gap-3 px-8 py-2',
                              density === 'responsive' &&
                                'min-h-11 sm:min-h-10',
                              itemDisabled && 'cursor-not-allowed opacity-50',
                              !itemDisabled && 'hover:bg-background-bottom'
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              disabled={itemDisabled}
                              onCheckedChange={() => toggle(opt.value)}
                            />
                            <span className="text-text-primary text-base">
                              {opt.label}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
      </div>

      {helperText && (
        <div
          className={cn(
            'border-background-border border-t px-4 py-2 text-sm tabular-nums',
            limitReached ? 'text-status-error-default' : 'text-text-tertiary'
          )}
          aria-live="polite"
        >
          {helperText}
        </div>
      )}
    </div>
  );
}
