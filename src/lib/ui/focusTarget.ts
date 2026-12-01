/**
 * Finding the control to focus inside a form field wrapper (e.g. a Section
 * whose id is the field path), used to move focus to the first invalid
 * field after a failed 下一步 (#1005).
 */

export const FOCUSABLE_SELECTOR = [
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'button',
  '[tabindex]',
]
  .map(
    (selector) =>
      `${selector}:not([disabled]):not([tabindex="-1"]):not([aria-hidden="true"])`
  )
  .join(', ');

/**
 * The control to focus inside a field wrapper: the one marked invalid
 * (e.g. a select trigger with aria-invalid="true"), else the first focusable
 * control. Radix Select's hidden native <select> is skipped (aria-hidden).
 */
export function findFieldFocusTarget(wrapper: HTMLElement): HTMLElement | null {
  if (wrapper.matches(FOCUSABLE_SELECTOR)) return wrapper;
  return (
    wrapper.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not([disabled]):not([aria-hidden="true"])'
    ) ?? wrapper.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
  );
}
