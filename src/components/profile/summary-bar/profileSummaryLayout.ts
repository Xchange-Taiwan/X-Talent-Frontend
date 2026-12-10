import { cn } from '@/lib/utils';

/**
 * Shared layout for the mentor / mentee profile summary bars (Design Hub
 * `.mp-summary`, #1006).
 *
 * - md and up: one row of N equal columns, 18px vertical padding, 22px
 *   padding on each side of a 1px column divider.
 * - Below md: two columns. Cells from the third one onward start a new row
 *   with a top divider, so a mentee's 探索方向 sits alone under 經驗 / 地點.
 */
const MD_GRID_COLUMNS: Record<number, string> = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-4',
};

export function getSummaryGridClassName(total: number): string {
  return cn(
    'border-background-border grid grid-cols-2 gap-y-4 border-y py-4 md:gap-y-0 md:py-[18px]',
    MD_GRID_COLUMNS[total] ?? MD_GRID_COLUMNS[4]
  );
}

export function getSummaryCellClassName(index: number, total: number): string {
  const isMobileSecondColumn = index % 2 === 1;
  const isMobileLaterRow = index >= 2;
  const isFirst = index === 0;
  const isLast = index === total - 1;

  return cn(
    'border-background-border min-w-0',
    isMobileSecondColumn ? 'border-l pl-4' : 'pr-4',
    isMobileLaterRow && 'border-t pt-4 md:border-t-0 md:pt-0',
    isFirst ? 'md:pl-0' : 'md:border-l md:pl-[22px]',
    isLast ? 'md:pr-0' : 'md:pr-[22px]'
  );
}

export const SUMMARY_LABEL_CLASS_NAME =
  'text-text-tertiary flex items-center gap-1.5 text-xs leading-5 font-normal md:gap-[7px] md:text-13 md:leading-5';

export const SUMMARY_ICON_CLASS_NAME = 'size-4 shrink-0';

// gap-1.5 + the unit's 2px margin = the design's space + 2px before 場 / 10.
export const SUMMARY_VALUE_ROW_CLASS_NAME = 'mt-2 flex items-baseline gap-1.5';

// text-22 is registered in src/design/tokens/font-size.ts, so cn() keeps it
// next to the colour class.
const SUMMARY_VALUE_BASE_CLASS_NAME =
  'text-text-primary text-22 leading-7 break-words md:text-2xl md:leading-[30px]';

export const SUMMARY_VALUE_CLASS_NAME = cn(
  SUMMARY_VALUE_BASE_CLASS_NAME,
  'font-semibold'
);

/** 地點 value: same size as the other values but weight 400. */
export const SUMMARY_LOCATION_VALUE_CLASS_NAME = cn(
  SUMMARY_VALUE_BASE_CLASS_NAME,
  'font-normal'
);

// Below md the unit shares the big number's 28px line-height (Design Hub
// .mp-summary, #1011); from md it keeps text-sm's 20px.
export const SUMMARY_UNIT_CLASS_NAME =
  'text-text-secondary ml-0.5 text-sm leading-7 font-normal md:leading-5';
