/**
 * Scrolling helpers that keep an element clear of the fixed site header
 * (#1003). The header is `fixed top-[var(--banner-height)] h-[70px]`
 * (`src/components/layout/Header/Header.tsx`), and the announcement banner
 * publishes its live height as `--banner-height` on <html>, so the visible
 * area starts at 70px + banner height.
 */

/** Height of the fixed site header (`h-[70px]` in Header.tsx). */
export const FIXED_HEADER_HEIGHT_PX = 70;

/** Breathing room between the header bottom and the revealed element. */
export const SCROLL_GAP_PX = 16;

function readBannerHeight(): number {
  if (typeof document === 'undefined') return 0;
  const root = document.documentElement;
  const raw =
    root.style.getPropertyValue('--banner-height') ||
    (typeof window !== 'undefined' &&
    typeof window.getComputedStyle === 'function'
      ? window.getComputedStyle(root).getPropertyValue('--banner-height')
      : '');
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Viewport y of the fixed header's bottom edge (header + banner). */
export function getFixedHeaderBottom(): number {
  return FIXED_HEADER_HEIGHT_PX + readBannerHeight();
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
  scrollY: number;
  viewportHeight: number;
  headerBottom: number;
  offset: number;
}

/**
 * The window scroll position that puts the element's top `offset` px from
 * the top of the viewport, or `null` when its top is already visible below
 * the header (so the page does not jump for no reason).
 */
export function computeScrollTop({
  elementTop,
  elementBottom,
  scrollY,
  viewportHeight,
  headerBottom,
  offset,
}: ComputeScrollTopInput): number | null {
  const topVisible = elementTop >= headerBottom && elementTop < viewportHeight;
  const bottomVisible =
    elementBottom === undefined || elementBottom <= viewportHeight;
  if (topVisible && bottomVisible) return null;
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
 * With `wholeElement`, an element whose bottom is cut off also scrolls.
 */
export function revealBelowHeader(
  element: Element | null | undefined,
  { wholeElement = false }: { wholeElement?: boolean } = {}
): boolean {
  if (!element || typeof window === 'undefined') return false;
  const rect = element.getBoundingClientRect();
  const top = computeScrollTop({
    elementTop: rect.top,
    elementBottom: wholeElement ? rect.bottom : undefined,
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
