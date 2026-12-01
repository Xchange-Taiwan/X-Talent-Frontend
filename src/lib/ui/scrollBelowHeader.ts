/**
 * Scrolling helpers that keep an element clear of the fixed site header
 * (#1003). The header is ixed top-[var(--banner-height)] h-[70px]
 * (src/components/layout/Header/Header.tsx), and the announcement banner
 * publishes its live height as --banner-height on <html>, so the visible
 * area starts at header height + banner height.
 *
 * The header height is read from the --header-height CSS variable
 * (defined on :root in src/styles/global.css), falling back to
 * DEFAULT_HEADER_HEIGHT_PX. Header.tsx / layout.tsx / toast.tsx still use
 * the literal 70px classes; switching them to the variable is a follow-up.
 */

/** Fallback for --header-height (h-[70px] in Header.tsx). */
export const DEFAULT_HEADER_HEIGHT_PX = 70;

/** Breathing room between the header bottom and the revealed element. */
export const SCROLL_GAP_PX = 16;

/** Reads a px CSS variable from <html> (inline style first, then computed). */
function readRootPxVariable(name: string): number | null {
  if (typeof document === 'undefined') return null;
  const root = document.documentElement;
  const raw =
    root.style.getPropertyValue(name) ||
    (typeof window !== 'undefined' &&
    typeof window.getComputedStyle === 'function'
      ? window.getComputedStyle(root).getPropertyValue(name)
      : '');
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : null;
}

function readHeaderHeight(): number {
  const value = readRootPxVariable('--header-height');
  return value !== null && value > 0 ? value : DEFAULT_HEADER_HEIGHT_PX;
}

function readBannerHeight(): number {
  const value = readRootPxVariable('--banner-height');
  return value !== null && value > 0 ? value : 0;
}

/** Viewport y of the fixed header's bottom edge (header + banner). */
export function getFixedHeaderBottom(): number {
  return readHeaderHeight() + readBannerHeight();
}

/** Where a revealed element's top should land: header + banner + gap. */
export function getScrollOffset(): number {
  return getFixedHeaderBottom() + SCROLL_GAP_PX;
}

export interface ComputeScrollTopInput {
  /** `getBoundingClientRect().top` of the element. */
  elementTop: number;
  /**
   * `getBoundingClientRect().bottom`. When given, the element only counts
   * as visible if it fits entirely in the viewport (used for form fields).
   */
  elementBottom?: number;
  /** Scroll even when the element is already visible. */
  force?: boolean;
  scrollY: number;
  viewportHeight: number;
  headerBottom: number;
  offset: number;
}

/**
 * The window scroll position that puts the element's top `offset` px from
 * the top of the viewport, or `null` when its top is already visible below
 * the header (so the page does not jump for no reason). With `force` it
 * always returns the target position.
 */
export function computeScrollTop({
  elementTop,
  elementBottom,
  force = false,
  scrollY,
  viewportHeight,
  headerBottom,
  offset,
}: ComputeScrollTopInput): number | null {
  const topVisible = elementTop >= headerBottom && elementTop < viewportHeight;
  const bottomVisible =
    elementBottom === undefined || elementBottom <= viewportHeight;
  if (!force && topVisible && bottomVisible) return null;
  return Math.max(0, scrollY + elementTop - offset);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
    return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scrolls the window so the element's top sits just below the fixed header.
 * Smooth unless the user prefers reduced motion. Returns whether it scrolled.
 * With `wholeElement`, an element whose bottom is cut off also scrolls;
 * with `force`, it scrolls even when the element is already visible.
 */
export function revealBelowHeader(
  element: Element | null | undefined,
  {
    wholeElement = false,
    force = false,
  }: { wholeElement?: boolean; force?: boolean } = {}
): boolean {
  if (!element || typeof window === 'undefined') return false;
  const rect = element.getBoundingClientRect();
  const top = computeScrollTop({
    elementTop: rect.top,
    elementBottom: wholeElement ? rect.bottom : undefined,
    force,
    scrollY: window.scrollY,
    viewportHeight: window.innerHeight,
    headerBottom: getFixedHeaderBottom(),
    offset: getScrollOffset(),
  });
  if (top === null) return false;
  window.scrollTo({
    top,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
  return true;
}
