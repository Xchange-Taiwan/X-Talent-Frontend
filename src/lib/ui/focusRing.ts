/**
 * Shared Tailwind CSS focus-ring style definitions.
 * Centralizing these class strings ensures visual consistency across the entire app
 * and makes it easy to update focus styling in one place.
 *
 * NOTE TO FUTURE CONTRIBUTORS:
 * Always import and use these constants (via the `@/lib/ui/focusRing` module)
 * instead of hand-writing individual focus classes like `focus-visible:ring-2 focus-visible:ring-ring` etc.
 * This guarantees a unified keyboard-accessibility experience across X-Talent.
 */

/**
 * Standard focus ring variant.
 * Standard case: ring-2, ring-ring color, ring-offset-2, outline-none.
 * Best for most standalone buttons, links, checkbox, select, and separate elements.
 */
export const FOCUS_RING_CLASSES =
  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

/**
 * Focus ring variant without offset.
 * Standard ring-2 and outline-none, but ring-offset-0.
 * Best for inputs, textareas, and other text fields where offset is undesirable or clips.
 */
export const FOCUS_RING_NO_OFFSET_CLASSES =
  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 focus-visible:outline-none';

/**
 * Strong focus-ring colour: recolours any focus ring above to `brand-700`
 * (`#1A7A7A`, Design Hub `--ds-focus`). Add it after a ring constant when the
 * default `ring` colour (brand-500) would not stand out:
 * - form controls (Q10: 2px dark-teal ring on the `#76808F` border);
 * - elements whose own fill is brand-500, e.g. a checked Checkbox or a selected
 *   calendar day, where a brand-500 ring would merge into the fill.
 * Usage: `cn(FOCUS_RING_NO_OFFSET_CLASSES, FOCUS_RING_STRONG_COLOR_CLASSES)`.
 */
export const FOCUS_RING_STRONG_COLOR_CLASSES = 'focus-visible:ring-brand-700';

/**
 * Group focus-ring variant.
 * Standard group-focus-visible style.
 * Use on elements nested inside a parent container with the 'group' class.
 */
export const GROUP_FOCUS_RING_CLASSES =
  'group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:outline-none';

/**
 * Focus-within variant, scoped to focus-visible.
 * Use on a parent element when a child input gets focus (e.g. search bars, custom inputs).
 * Uses `has-[:focus-visible]` rather than `focus-within` so mouse clicks on the child
 * don't trigger the parent's ring - only keyboard focus does.
 */
export const FOCUS_WITHIN_RING_CLASSES =
  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:outline-none';

/**
 * Focus-within variant without offset, scoped to focus-visible.
 * Use on a parent container when a child input gets focus and offset-2 would float or clip.
 * Best for textareas, inputs, or compact elements styled as a single composite field.
 * Uses `has-[:focus-visible]` rather than `focus-within` so mouse clicks on the child
 * don't trigger the parent's ring - only keyboard focus does.
 */
export const FOCUS_WITHIN_RING_NO_OFFSET_CLASSES =
  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-0 has-[:focus-visible]:outline-none';

/**
 * Focus container ring variant using has-[input:focus-visible].
 * Use on a parent container when a child input is focused via keyboard (focus-visible).
 * This avoids showing focus rings on mouse clicks and prevents double-ring visual clutter.
 */
export const FOCUS_CONTAINER_RING_CLASSES =
  'has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:outline-none';

/**
 * Focus container ring without offset, using has-[input:focus-visible].
 * Same trigger as FOCUS_CONTAINER_RING_CLASSES, but one ring right on the
 * container's border with no white offset band, so it never reads as a double
 * ring (#1010 visual gate). Recolour with
 * `has-[input:focus-visible]:ring-brand-700` to match the form controls.
 */
export const FOCUS_CONTAINER_RING_NO_OFFSET_CLASSES =
  'has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-0 has-[input:focus-visible]:outline-none';

/**
 * Inset focus-within ring: one 2px brand-700 ring drawn *inside* a row when a
 * child control has keyboard focus (#1014). Inset, so a row at the edge of a
 * scrolling list (overflow-y-auto) is never clipped, and with no offset band
 * it never reads as a double ring. Pair it with FOCUS_RING_DELEGATED_CLASSES
 * on the child so only the row shows a ring.
 */
export const FOCUS_WITHIN_RING_INSET_CLASSES =
  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-700 has-[:focus-visible]:ring-inset has-[:focus-visible]:outline-none';

/**
 * Turns off a control's own focus ring because its parent draws one (e.g.
 * FOCUS_WITHIN_RING_INSET_CLASSES on a checkbox row). Pass it through the
 * control's className so tailwind-merge drops the control's ring-2 / offset.
 */
export const FOCUS_RING_DELEGATED_CLASSES =
  'focus-visible:ring-0 focus-visible:ring-offset-0';
