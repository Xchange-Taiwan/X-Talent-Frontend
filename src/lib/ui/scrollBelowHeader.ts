/**
 * Scrolling helpers that keep an element clear of the fixed site header
 * (#1003). The header is `fixed top-[var(--banner-height)]` with height
 * `var(--header-height)` (`src/components/layout/Header/Header.tsx`), and
 * the announcement banner publishes its live height as `--banner-height` on
 * <html>, so the visible area starts at header height + banner height.
 *
 * `--header-height` is defined on :root in `src/styles/global.css` and is
 * the single source for the header, the page offset (layout.tsx) and the
 * toast offset (toast.tsx); DEFAULT_HEADER_HEIGHT_PX is only the fallback.
 */

import { prefersReducedMotion } from './reducedMotion';

/** Fallback for `--header-height` (70px, see global.css). */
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
  /**
   * `getBoundingClientRect().top` of a container to prefer (e.g. the
   * stepper card after jumping back to a step). When a scroll is needed,
   * the container top goes below the header instead if the whole element
   * (`elementTop`..`elementBottom`) still fits in the viewport from there,
   * so the step title and progress stay in view (#1003). Needs
   * `elementBottom`; without it the element itself is revealed.
   */
  containerTop?: number;
  scrollY: number;
  viewportHeight: number;
  headerBottom: number;
  offset: number;
}

/** Window scroll position that puts a viewport `top` at `offset`, clamped at 0. */
function scrollTopFor(scrollY: number, top: number, offset: number): number {
  return Math.max(0, scrollY + top - offset);
}

/**
 * The window scroll position that puts the element's top `offset` px from
 * the top of the viewport, or `null` when its top is already visible below
 * the header (so the page does not jump for no reason). With `force` it
 * always returns the target position. With `containerTop`, see
 * {@link ComputeScrollTopInput.containerTop}.
 */
export function computeScrollTop({
  elementTop,
  elementBottom,
  force = false,
  containerTop,
  scrollY,
  viewportHeight,
  headerBottom,
  offset,
}: ComputeScrollTopInput): number | null {
  const topVisible = elementTop >= headerBottom && elementTop < viewportHeight;
  const bottomVisible =
    elementBottom === undefined || elementBottom <= viewportHeight;
  if (!force && topVisible && bottomVisible) return null;
  const elementScroll = scrollTopFor(scrollY, elementTop, offset);
  if (containerTop === undefined || elementBottom === undefined) {
    return elementScroll;
  }
  const containerScroll = scrollTopFor(scrollY, containerTop, offset);
  const shift = containerScroll - scrollY;
  const fitsBelowContainer =
    elementTop - shift >= headerBottom &&
    elementBottom - shift <= viewportHeight;
  return fitsBelowContainer ? containerScroll : elementScroll;
}

/**
 * Attribute that marks a multi-step form's card (StepFormShell), whose top
 * holds the progress bar and step title.
 */
export const STEP_FORM_CARD_ATTRIBUTE = 'data-step-form-card';

/**
 * Attribute that marks the scrolling area inside that card (#1020): the page
 * content scrolls there, while the progress bar and the buttons stay put.
 */
export const STEP_FORM_SCROLL_ATTRIBUTE = 'data-step-form-scroll';

/**
 * Scrolls the window so the element's top sits just below the fixed header.
 * Smooth unless the user prefers reduced motion. Returns whether it scrolled.
 * With `wholeElement`, an element whose bottom is cut off also scrolls;
 * with `force`, it scrolls even when the element is already visible.
 * With `preferContainer` (e.g. the stepper card after jumping back to a
 * step), a needed scroll puts the container's top below the header instead
 * when the whole element still fits in the viewport from there, so the step
 * title and progress stay in view (#1003); the rule itself lives in
 * computeScrollTop (`containerTop`) and needs `wholeElement`.
 */
export function revealBelowHeader(
  element: Element | null | undefined,
  {
    wholeElement = false,
    force = false,
    preferContainer,
  }: {
    wholeElement?: boolean;
    force?: boolean;
    preferContainer?: Element | null;
  } = {}
): boolean {
  if (!element || typeof window === 'undefined') return false;
  const rect = element.getBoundingClientRect();
  const elementTop = rect.top;
  const elementBottom = rect.bottom;
  const top = computeScrollTop({
    elementTop,
    elementBottom: wholeElement ? elementBottom : undefined,
    force,
    containerTop: preferContainer
      ? preferContainer.getBoundingClientRect().top
      : undefined,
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
