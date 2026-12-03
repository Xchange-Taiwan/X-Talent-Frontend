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

/**
 * Marks a form field's own block (label + control + error message): set by
 * FormItem (`src/components/ui/form.tsx`).
 */
export const FORM_ITEM_ATTRIBUTE = 'data-form-item';

/**
 * The part of a field wrapper to scroll into view after focusing `target`
 * (#1005):
 * - a wrapper holding several fields (work experiences, links): the focused
 *   control's own FormItem, so a wrapper taller than the viewport does not
 *   scroll to its top and leave the field off-screen;
 * - a wrapper holding one field (a Section with its title) or a control
 *   outside any FormItem (e.g. the avatar button): the whole wrapper, so the
 *   title above the control stays in view.
 */
export function findFieldRevealTarget(
  wrapper: HTMLElement,
  target: Element | null
): HTMLElement {
  const selector = `[${FORM_ITEM_ATTRIBUTE}]`;
  if (wrapper.querySelectorAll(selector).length < 2) return wrapper;
  const item = target?.closest<HTMLElement>(selector);
  return item && wrapper.contains(item) ? item : wrapper;
}
