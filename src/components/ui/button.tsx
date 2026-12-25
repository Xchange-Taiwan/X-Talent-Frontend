import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import {
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_STRONG_COLOR_CLASSES,
} from '@/lib/ui/focusRing';
import {
  HOVER_DESTRUCTIVE_CTA_CLASSES,
  HOVER_GHOST_CLASSES,
  HOVER_PRIMARY_CTA_CLASSES,
  HOVER_SECONDARY_OUTLINE_CLASSES,
} from '@/lib/ui/hoverStyles';
import { cn } from '@/lib/utils';

/**
 * Disabled fill of the primary button: the Design Hub's
 * `--ds-action-disabled-bg`, i.e. 32% brand-500 mixed into background-bottom
 * (renders #B5E8E8), built from the existing colour tokens so it follows
 * them if they change.
 */
export const PRIMARY_DISABLED_BG_CLASS =
  'disabled:bg-[color-mix(in_srgb,hsl(var(--color-brand-500))_32%,hsl(var(--color-background-bottom)))]';

/**
 * Pressed fill of the primary button: the Design Hub v25
 * `--ds-action-primary-active`, i.e. 92% of the hover fill (brand-600) mixed
 * with 8% text-primary (renders about #23989A).
 */
export const PRIMARY_ACTIVE_BG_CLASS =
  'active:bg-[color-mix(in_srgb,hsl(var(--color-brand-600))_92%,hsl(var(--color-text-primary)))]';

/**
 * Primary (`default`) button, public Design Hub v25 (Bonny 12/03, X-Tracker
 * #1010; replaces the 12/02 dark teal):
 * - light teal `#2DC4BF` (`action-primary` token, `--ds-action-primary-bg`)
 *   fill, white 14px Regular text. White on this fill is about 2.15:1, below
 *   the 4.5:1 of #984; Bonny asked for it to be recorded, not changed. (The
 *   Hub's high-contrast mode swaps in the dark teal; not implemented here.)
 * - hover brand-600 (`--ds-action-primary-hover`), pressed
 *   `PRIMARY_ACTIVE_BG_CLASS` (`--ds-action-primary-active`);
 * - keyboard focus: the shared single no-offset ring in brand-700
 *   (`--ds-focus`, `FOCUS_RING_STRONG_COLOR_CLASSES`): a brand-500 ring would
 *   vanish next to the light fill (1.06:1); brand-700 is 2.38:1 against the
 *   fill and 5.11:1 against white;
 * - disabled: pale teal fill with white text at full opacity
 *   (`--ds-action-disabled-bg`), except while busy (`loading` →
 *   `aria-busy`), where the normal fill and white text stay (even over a
 *   caller's own disabled colours) so a 「儲存中...」 label remains readable.
 * The 16px radius and the 44px / 48px heights come from `shape` / `size`.
 */
const PRIMARY_BUTTON_CLASSES = cn(
  'bg-action-primary text-text-white font-normal',
  HOVER_PRIMARY_CTA_CLASSES,
  PRIMARY_ACTIVE_BG_CLASS,
  FOCUS_RING_STRONG_COLOR_CLASSES,
  'disabled:opacity-100',
  PRIMARY_DISABLED_BG_CLASS,
  'aria-busy:disabled:bg-action-primary aria-busy:disabled:text-text-white'
);

/**
 * `cancel` (取消預約, #1061): quiet grey button. `#F5F5F5` (`background-bottom`) fill from
 * `sm` up, no fill on mobile, `#474D57` (`text-secondary`) text, 14px Regular.
 * The hover fill is the next grey step so it still reads on the desktop fill.
 */
const CANCEL_BUTTON_CLASSES =
  'bg-transparent text-text-secondary font-normal hover:bg-background-bottom sm:bg-background-bottom sm:hover:bg-gray-100';

/**
 * `dangerSoft` (婉拒預約 / 移除, #1061): low-emphasis red. `#FEEFEC` fill
 * (`status-error-surface`), `#A33018` text (`status-error-text`), 14px Regular.
 * Not a replacement for `destructive`, which stays the solid red used by
 * delete account and the confirm buttons inside dialogs.
 */
const DANGER_SOFT_BUTTON_CLASSES =
  'bg-status-error-surface text-status-error-text font-normal hover:brightness-95';

/**
 * Keyboard focus of EVERY variant (#1010 visual gate): one 2px `ring`
 * (brand-500) ring straight outside the button, no white offset band, so it
 * never reads as a double ring. The ring sits outside the button, so it shows
 * against the page and the fill: red (destructive), white / grey (outline,
 * secondary) and transparent (ghost, link) all keep the brand-500 ring
 * visible. Light teal fills need the darker brand-700 ring
 * (`FOCUS_RING_STRONG_COLOR_CLASSES`): the primary sets it itself; a caller
 * that fills a button with brand-500 (e.g. selected calendar days) must too.
 */
const buttonVariants = cva(
  `inline-flex items-center justify-center text-sm font-medium transition-colors ${FOCUS_RING_NO_OFFSET_CLASSES} disabled:pointer-events-none disabled:opacity-50`,
  {
    variants: {
      variant: {
        default: PRIMARY_BUTTON_CLASSES,
        destructive: cn(
          'bg-status-error-default text-text-white',
          HOVER_DESTRUCTIVE_CTA_CLASSES
        ),
        cancel: CANCEL_BUTTON_CLASSES,
        dangerSoft: DANGER_SOFT_BUTTON_CLASSES,
        outline: cn(
          'border border-background-border bg-background-white',
          HOVER_SECONDARY_OUTLINE_CLASSES
        ),
        secondary:
          'bg-background-bottom text-text-primary hover:bg-background-bottom/80',
        ghost: HOVER_GHOST_CLASSES,
        link: 'text-brand-500 underline-offset-4 hover:underline',
      },
      // Design Hub: general 44px / large 48px (15px / 22px text), 20px side
      // padding. sm and icon have no design value yet and stay as they were.
      size: {
        default: 'h-11 px-5 py-2',
        sm: 'h-9 px-3',
        lg: 'h-12 px-8 text-15',
        icon: 'size-10',
      },
      // 16px radius for every button (Design Hub `.btn` radius), pill stays.
      shape: {
        default: 'rounded-2xl',
        pill: 'rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      shape: 'default',
    },
  }
);

/**
 * Properties for the Button component. Inherits all standard HTML button attributes
 * and variant configuration properties from the CVA (class-variance-authority) configuration.
 */
export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /**
   * The visual style variant of the button.
   * @default 'default'
   */
  variant?:
    | 'default'
    | 'destructive'
    | 'cancel'
    | 'dangerSoft'
    | 'outline'
    | 'secondary'
    | 'ghost'
    | 'link'
    | null;

  /**
   * The size of the button, controlling height and padding.
   * @default 'default'
   */
  size?: 'default' | 'sm' | 'lg' | 'icon' | null;

  /**
   * The shape / border-radius configuration of the button.
   * @default 'default'
   */
  shape?: 'default' | 'pill' | null;

  /**
   * Busy state for an in-flight submit / save / fetch: disables the button
   * and sets `aria-busy`, which keeps the primary's normal fill (not the pale
   * disabled fill) so the loading label stays readable. Use plain
   * `disabled` for "cannot act yet" states such as validation errors.
   * @default false
   */
  loading?: boolean;

  /**
   * If true, the button will render as its child component instead of a native button element.
   * This is useful when you want to use custom elements (like Next.js Link) but keep button styling.
   * @default false
   */
  asChild?: boolean;
}

/**
 * A highly customizable and reusable Button component that supports various visual styles,
 * sizes, and shapes based on the class-variance-authority (CVA) design token mappings.
 * It also supports custom elements via Radix UI's Slot wrapper using the `asChild` property.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      shape,
      asChild = false,
      loading = false,
      disabled,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, shape, className }))}
        ref={ref}
        {...props}
        disabled={disabled || loading}
        aria-busy={loading || props['aria-busy'] || undefined}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
