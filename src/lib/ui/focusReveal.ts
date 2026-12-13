/**
 * Keeps a focused control clear of sticky chrome at both viewport edges
 * (#1007, WCAG 2.4.11 Focus Not Obscured). Pure DOM helpers, no React: the
 * profile editor's `useKeepFocusClearOfChrome` calls them with the margins
 * it measures (site header + banner + chapter strip on top, save bar at the
 * bottom).
 *
 * Unlike `revealBelowHeader` (scrollBelowHeader.ts), which puts an
 * element's top a fixed gap under the site header with a smooth scroll, this
 * moves the page only as far as needed to bring the whole control into the
 * clear area, instantly, so it never fights the browser's own focus scroll
 * and stays reduced-motion safe.
 */

/** How far from the top / bottom viewport edges a control must stay (px). */
export interface FocusRevealMargins {
  top: number;
  bottom: number;
}

/**
 * Window scroll delta that brings a focused control fully into the area left
 * clear by the sticky chrome (`marginTop` .. viewport - `marginBottom`), or
 * null when it already is. A control taller than that area is aligned to its
 * top. Rects are viewport coordinates.
 */
export function computeFocusRevealDelta({
  top,
  bottom,
  viewportHeight,
  marginTop,
  marginBottom,
}: {
  top: number;
  bottom: number;
  viewportHeight: number;
  marginTop: number;
  marginBottom: number;
}): number | null {
  const clearBottom = viewportHeight - marginBottom;
  if (bottom - top > clearBottom - marginTop) {
    const delta = top - marginTop;
    return Math.abs(delta) < 1 ? null : delta;
  }
  if (top < marginTop) return top - marginTop;
  if (bottom > clearBottom) return bottom - clearBottom;
  return null;
}

/**
 * Scrolls the window, instantly, just enough to bring `target` fully into
 * the area the sticky chrome leaves clear (see computeFocusRevealDelta).
 * Instant, so it is reduced-motion safe. Returns whether it scrolled.
 */
export function revealIfObscured(
  target: Element,
  { top: marginTop, bottom: marginBottom }: FocusRevealMargins
): boolean {
  if (typeof window === 'undefined') return false;
  const rect = target.getBoundingClientRect();
  const delta = computeFocusRevealDelta({
    top: rect.top,
    bottom: rect.bottom,
    viewportHeight: window.innerHeight,
    marginTop,
    marginBottom,
  });
  if (delta === null) return false;
  window.scrollBy({ top: delta, behavior: 'auto' });
  return true;
}

/**
 * Scrolls a scrolling container (never the window), instantly, just enough
 * to bring `target` fully into the container's visible box — the same rule
 * as revealIfObscured, with the container's box as the viewport. Used by
 * lists that focus an off-screen row with `preventScroll` (#1014). Returns
 * whether it scrolled.
 */
export function revealWithinContainer(
  container: HTMLElement,
  target: Element,
  { top: marginTop, bottom: marginBottom }: FocusRevealMargins = {
    top: 0,
    bottom: 0,
  }
): boolean {
  const box = container.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const delta = computeFocusRevealDelta({
    top: rect.top,
    bottom: rect.bottom,
    viewportHeight: box.bottom,
    marginTop: box.top + marginTop,
    marginBottom,
  });
  if (delta === null) return false;
  container.scrollTop += delta;
  return true;
}
