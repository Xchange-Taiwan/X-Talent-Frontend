import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { extendTailwindMerge } from 'tailwind-merge';

import { FOCUS_RING_CLASSES } from '@/lib/ui/focusRing';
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
 * Primary (`default`) button, Bonny 12/02 Q1 (X-Tracker #1010):
 * - dark teal `#1A7A7A` (brand-700) fill, white 14px Regular text;
 * - hover brand-800, pressed brand-900 (Design Hub `--ds-brand-hover` /
 *   `--ds-brand-active`);
 * - keyboard focus: ONE 2px `ring` (brand-500) ring straight outside the
 *   button, no white offset band, so it never reads as a double ring and the
 *   lighter teal stands out against both the dark fill and white pages;
 * - disabled: pale teal fill with white text at full opacity (Design Hub),
 *   except while busy (`aria-busy`), where the dark fill stays so a
 *   「儲存中...」 label remains readable.
 * The 16px radius and the 44px / 48px heights come from `shape` / `size`.
 */
const PRIMARY_BUTTON_CLASSES = cn(
  'bg-brand-700 text-text-white font-normal',
  HOVER_PRIMARY_CTA_CLASSES,
  'active:bg-brand-900',
  'focus-visible:ring-offset-0',
  'disabled:opacity-100',
  PRIMARY_DISABLED_BG_CLASS,
  'aria-busy:disabled:bg-brand-700'
);

const buttonVariants = cva(
  `inline-flex items-center justify-center text-sm font-medium ring-offset-background-white transition-colors ${FOCUS_RING_CLASSES} disabled:pointer-events-none disabled:opacity-50`,
  {
    variants: {
      variant: {
        default: PRIMARY_BUTTON_CLASSES,
        destructive: cn(
          'bg-status-error-default text-text-white',
          HOVER_DESTRUCTIVE_CTA_CLASSES
        ),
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
 * tailwind-merge does not know the theme's custom `text-15` font size and
 * would read it as a text colour, dropping the primary's `text-text-white`
 * (and keeping `text-sm`). Register it as a font size for Button merges.
 */
const mergeButtonClasses = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['15'] }] } },
});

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
  ({ className, variant, size, shape, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={mergeButtonClasses(
          buttonVariants({ variant, size, shape, className })
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
