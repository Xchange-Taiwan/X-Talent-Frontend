'use client';

import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'lucide-react';
import * as React from 'react';
import { DayButton, DayPicker, getDefaultClassNames } from 'react-day-picker';

import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type CalendarVariant = 'default' | 'profile';

/**
 * Whether the day button should draw the today mark. Passed by context because
 * react-day-picker renders `DayButton` itself (#1011).
 */
const CalendarTodayStyleContext = React.createContext(true);

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'label',
  buttonVariant = 'ghost',
  formatters,
  components,
  showTodayStyle = true,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>['variant'];
  showTodayStyle?: boolean;
  variant?: CalendarVariant;
}) {
  const defaultClassNames = getDefaultClassNames();

  const isProfile = variant === 'profile';

  return (
    <CalendarTodayStyleContext.Provider value={showTodayStyle}>
      <DayPicker
        showOutsideDays={showOutsideDays}
        className={cn(
          [
            'group/calendar',

            // Calendar width is controlled by ScheduleCalendar.
            'w-[var(--calendar-width)]',
            'max-w-full',
            'mx-auto',

            'bg-background-white',
            'p-3',

            // Fallback values.
            '[--calendar-width:100%]',
            '[--cell-size:2rem]',
            '[--calendar-day-font-size:0.875rem]',
            '[--calendar-weekday-font-size:0.8rem]',
            '[--calendar-caption-font-size:0.875rem]',
            '[--calendar-chevron-size:1rem]',

            '[[data-slot=card-content]_&]:bg-transparent',
            '[[data-slot=popover-content]_&]:bg-transparent',
          ].join(' '),
          String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
          String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
          className
        )}
        captionLayout={captionLayout}
        formatters={{
          formatMonthDropdown: (date) =>
            isProfile
              ? date.toLocaleString('default', { month: 'long' })
              : date.toLocaleString('default', { month: 'short' }),
          formatWeekdayName: (date) =>
            isProfile
              ? date.toLocaleString('default', { weekday: 'narrow' })
              : date.toLocaleString('default', { weekday: 'short' }),
          ...formatters,
        }}
        classNames={{
          root: cn(defaultClassNames.root),

          months: cn(
            'relative flex w-full flex-col gap-4 md:flex-row',
            defaultClassNames.months
          ),

          month: cn('flex w-full flex-col gap-4', defaultClassNames.month),

          nav: cn(
            isProfile
              ? 'absolute top-0 right-0 flex items-center justify-end gap-1'
              : 'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1',
            defaultClassNames.nav
          ),

          button_previous: cn(
            buttonVariants({ variant: buttonVariant }),
            '!h-[var(--cell-size)] !w-[var(--cell-size)] p-0 select-none aria-disabled:opacity-50',
            defaultClassNames.button_previous
          ),

          button_next: cn(
            buttonVariants({ variant: buttonVariant }),
            '!h-[var(--cell-size)] !w-[var(--cell-size)] p-0 select-none aria-disabled:opacity-50',
            defaultClassNames.button_next
          ),

          month_caption: cn(
            isProfile
              ? 'flex h-[var(--cell-size)] w-full items-center justify-start'
              : 'flex h-[var(--cell-size)] w-full items-center justify-center px-[var(--cell-size)]',
            defaultClassNames.month_caption
          ),

          dropdowns: cn(
            isProfile
              ? 'flex h-[var(--cell-size)] items-center justify-start gap-1 text-[length:var(--calendar-caption-font-size)] font-medium text-text-secondary'
              : 'flex h-[var(--cell-size)] w-full items-center justify-center gap-1.5 text-[length:var(--calendar-caption-font-size)] font-medium',
            defaultClassNames.dropdowns
          ),

          dropdown_root: cn(
            isProfile
              ? 'relative inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-sm font-semibold text-text-primary hover:bg-background-bottom-secondary'
              : // Reconciled with standard ring-2 and ring-ring focus styles for visual consistency across the app
                'relative rounded-md border border-background-border shadow-sm has-focus:border-ring has-focus:ring-2 has-focus:ring-ring',
            defaultClassNames.dropdown_root
          ),

          dropdown: cn(
            'absolute inset-0 bg-background-white opacity-0',
            defaultClassNames.dropdown
          ),

          caption_label: cn(
            isProfile
              ? 'font-medium text-text-secondary select-none'
              : 'font-medium select-none',
            captionLayout === 'label'
              ? 'text-[length:var(--calendar-caption-font-size)]'
              : isProfile
                ? 'flex h-8 items-center gap-1 rounded-md text-[length:var(--calendar-caption-font-size)] [&>svg]:size-3.5 [&>svg]:text-text-tertiary'
                : 'flex h-8 items-center gap-1 rounded-md pr-1 pl-2 text-[length:var(--calendar-caption-font-size)] [&>svg]:size-3.5 [&>svg]:text-text-tertiary',
            defaultClassNames.caption_label
          ),

          weekdays: cn(
            'grid w-full grid-cols-7 gap-1',
            defaultClassNames.weekdays
          ),

          weekday: cn(
            isProfile
              ? 'flex h-[var(--cell-size)] items-center justify-center rounded-md text-[length:var(--calendar-weekday-font-size)] font-semibold text-text-primary select-none'
              : 'flex h-[var(--cell-size)] items-center justify-center rounded-md text-[length:var(--calendar-weekday-font-size)] font-normal text-text-tertiary select-none',
            defaultClassNames.weekday
          ),

          week: cn(
            'mt-2 grid w-full grid-cols-7 gap-1',
            defaultClassNames.week
          ),

          week_number_header: cn(
            'w-[var(--cell-size)] select-none',
            defaultClassNames.week_number_header
          ),

          week_number: cn(
            'text-[length:var(--calendar-weekday-font-size)] text-text-tertiary select-none',
            defaultClassNames.week_number
          ),

          day: cn(
            'group/day relative flex h-[var(--cell-size)] min-w-0 items-center justify-center p-0 text-center select-none [&:first-child[data-selected=true]_button]:rounded-l-full [&:last-child[data-selected=true]_button]:rounded-r-full',
            defaultClassNames.day
          ),

          range_start: cn(
            'rounded-l-md bg-background-bottom',
            defaultClassNames.range_start
          ),

          range_middle: cn('rounded-none', defaultClassNames.range_middle),

          range_end: cn(
            'rounded-r-md bg-background-bottom',
            defaultClassNames.range_end
          ),

          // The today mark is drawn on the round day button (CalendarDayButton),
          // not on this 42x32 cell, whose rounded border was an ellipse (#1011).
          today: defaultClassNames.today,

          outside: cn(
            'text-text-tertiary aria-selected:text-text-tertiary',
            defaultClassNames.outside
          ),

          disabled: cn(
            'text-text-tertiary opacity-50',
            defaultClassNames.disabled
          ),

          hidden: cn('invisible', defaultClassNames.hidden),

          ...classNames,
        }}
        components={{
          Root: ({ className, rootRef, ...props }) => {
            return (
              <div
                data-slot="calendar"
                data-variant={variant}
                ref={rootRef}
                className={cn(className)}
                {...props}
              />
            );
          },

          Chevron: ({ className, orientation, ...props }) => {
            const iconClassName = cn(
              'h-[var(--calendar-chevron-size)] w-[var(--calendar-chevron-size)]',
              className
            );

            if (orientation === 'left') {
              return <ChevronLeftIcon className={iconClassName} {...props} />;
            }

            if (orientation === 'right') {
              return <ChevronRightIcon className={iconClassName} {...props} />;
            }

            return <ChevronDownIcon className={iconClassName} {...props} />;
          },

          DayButton: CalendarDayButton,

          WeekNumber: ({ children, ...props }) => {
            return (
              <td {...props}>
                <div className="flex h-[var(--cell-size)] w-[var(--cell-size)] items-center justify-center text-center">
                  {children}
                </div>
              </td>
            );
          },

          ...components,
        }}
        {...props}
      />
    </CalendarTodayStyleContext.Provider>
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const defaultClassNames = getDefaultClassNames();
  const showTodayStyle = React.useContext(CalendarTodayStyleContext);

  const ref = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (modifiers.focused) {
      ref.current?.focus();
    }
  }, [modifiers.focused]);

  const isAvailable =
    Boolean((modifiers as Record<string, boolean>).available) ||
    Boolean(className?.includes('rdp-day-available'));

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString()}
      data-testid={`day-${day.date.getFullYear()}-${String(day.date.getMonth() + 1).padStart(2, '0')}-${String(day.date.getDate()).padStart(2, '0')}`}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        defaultClassNames.day,
        className,
        [
          'flex',

          // Keep the circle responsive and round.
          '!h-auto',
          '!w-full',
          'aspect-square',
          'max-w-[var(--cell-size)]',

          'shrink-0',
          'flex-col',
          'items-center',
          'justify-center',
          'gap-1',
          'rounded-full',

          // Controlled by ScheduleCalendar size.
          'text-[length:var(--calendar-day-font-size)]',

          'font-normal',
          'leading-none',

          // Range / selected states.
          'data-[range-end=true]:rounded-md',
          'data-[range-middle=true]:rounded-none',
          'data-[range-start=true]:rounded-md',
          'data-[range-end=true]:bg-brand-500',
          'data-[range-middle=true]:bg-background-bottom',
          'data-[range-start=true]:bg-brand-500',
          'data-[selected-single=true]:bg-brand-500',
          'data-[selected-single=true]:text-text-primary',
          'group-data-[variant=profile]/calendar:data-[selected-single=true]:bg-brand-100',
          'group-data-[variant=profile]/calendar:data-[selected-single=true]:text-text-primary',
          'group-data-[variant=profile]/calendar:data-[selected-single=true]:font-medium',
          'group-data-[variant=profile]/calendar:data-[selected-single=true]:border',
          'group-data-[variant=profile]/calendar:data-[selected-single=true]:border-brand-300',
          'data-[range-end=true]:text-text-primary',
          'data-[range-middle=true]:text-text-primary',
          'data-[range-start=true]:text-text-primary',

          // Focus state. Reconciled with standard ring-2 and ring-ring focus styles for visual consistency across the app.
          'group-data-[focused=true]/day:relative',
          'group-data-[focused=true]/day:z-10',
          'group-data-[focused=true]/day:border-ring',
          'group-data-[focused=true]/day:ring-2',
          'group-data-[focused=true]/day:ring-ring',
          // The shared Button ring has no offset (#1010), so on a brand-500
          // filled day it would merge into the fill; ring those in brand-700.
          // Same colour as FOCUS_RING_STRONG_COLOR_CLASSES (@/lib/ui/focusRing),
          // written out here because Tailwind only generates literal
          // data-[...]: variant class names.
          'data-[selected-single=true]:focus-visible:ring-brand-700',
          'data-[range-start=true]:focus-visible:ring-brand-700',
          'data-[range-end=true]:focus-visible:ring-brand-700',

          '[&>span]:text-xs',
          '[&>span]:opacity-70',
        ].join(' '),

        // Today mark: same circle as the button. Skipped on the selected day
        // so only the selected circle shows (#1011).
        showTodayStyle &&
          modifiers.today &&
          !modifiers.selected &&
          'border-brand-500 text-brand-500 border',

        isAvailable &&
          !modifiers.selected &&
          !modifiers.disabled &&
          'bg-brand-500/20 hover:bg-brand-500/30',

        !modifiers.disabled &&
          'group-data-[variant=profile]/calendar:text-text-primary group-data-[variant=profile]/calendar:font-medium'
      )}
      {...props}
    />
  );
}

export { Calendar, CalendarDayButton };
