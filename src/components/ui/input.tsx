import * as React from 'react';

import {
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_CONTROL_HEIGHT_CLASSES,
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_TEXT_TRACKING_CLASSES,
  type FormTextTracking,
  resolveFormTextTracking,
} from '@/lib/ui/formControl';
import { cn } from '@/lib/utils';

/**
 * Properties for the Input component. Inherits all standard HTML input element attributes.
 */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /**
   * The type of input to render (e.g., 'text', 'email', 'password', 'number', 'file', etc.).
   * @default 'text'
   */
  type?: string;

  /**
   * Whether the input is disabled and cannot be interacted with.
   * @default false
   */
  disabled?: boolean;

  /**
   * Short hint that describes the expected value of the input field.
   */
  placeholder?: string;

  /**
   * The controlled value of the input field.
   */
  value?: string | number | readonly string[];

  /**
   * Event handler triggered when the input value changes.
   */
  onChange?: React.ChangeEventHandler<HTMLInputElement>;

  /**
   * Letter-spacing override. By default Chinese text fields get 5% tracking
   * and e-mail / URL / phone / password / number / name fields keep normal
   * spacing (inferred from `type`, `inputMode` and `autoComplete`).
   */
  tracking?: FormTextTracking;
}

/**
 * A standard, stylized Input component for user text, email, password, and file entries.
 * Uses the shared form-control look (Bonny 12/02 Q10, #1010): 16px radius,
 * #76808F border, #474D57 text, 48px / 16px text on mobile and 44px / 14px
 * from `md`, one 2px brand-700 focus ring, red border while `aria-invalid`.
 *
 * Letter-spacing: Chinese UI text gets 5% (`0.05em`); e-mail / URL / phone /
 * password / number inputs and name fields (`autoComplete="name"`) keep normal
 * spacing automatically - see `resolveFormTextTracking`. Pass
 * `tracking="normal"` for any other English-only field.
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, tracking, ...props }, ref) => {
    const resolvedTracking = resolveFormTextTracking({
      tracking,
      type,
      inputMode: props.inputMode,
      autoComplete: props.autoComplete,
    });
    return (
      <input
        type={type}
        className={cn(
          'bg-background-white ring-offset-background-white flex w-full px-3 py-2 file:border-0 file:bg-transparent file:text-sm file:font-medium',
          FORM_CONTROL_SURFACE_CLASSES,
          FORM_CONTROL_HEIGHT_CLASSES,
          FORM_CONTROL_FOCUS_CLASSES,
          FORM_TEXT_TRACKING_CLASSES[resolvedTracking],
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
