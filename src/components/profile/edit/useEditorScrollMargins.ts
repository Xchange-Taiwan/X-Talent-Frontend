'use client';

import type React from 'react';
import { useEffect, useRef, useState } from 'react';

/** Tailwind `lg`: the chapter nav turns from a top strip into a side column. */
const DESKTOP_QUERY = '(min-width: 1024px)';

/**
 * Air between the sticky chrome and a revealed element. Mobile keeps the
 * 3px the chapter targets always had under the 77px chapter strip; desktop
 * keeps the 30px the chapter column sits under the site header.
 */
export const MOBILE_TOP_CLEARANCE_PX = 3;
export const DESKTOP_TOP_CLEARANCE_PX = 30;
/** Room above the save bar so a 2px focus ring stays visible too. */
export const SAVE_BAR_CLEARANCE_PX = 8;

/** CSS variables the editor content reads (see EDITOR_CONTENT_SCROLL_MARGIN_CLASSES). */
export const EDITOR_SCROLL_MARGIN_TOP_VAR = '--editor-scroll-margin-top';
export const EDITOR_SCROLL_MARGIN_BOTTOM_VAR = '--editor-scroll-margin-bottom';

export interface EditorScrollMarginsInput {
  /** Bottom of the fixed site header + announcement banner. */
  headerBottom: number;
  chapterNavHeight: number;
  /** True below `lg`, where the chapter nav is a strip pinned at the top. */
  chapterNavOnTop: boolean;
  /** Rendered save bar height, including its safe-area padding. */
  saveBarHeight: number;
  saveBarVisible: boolean;
}

export interface EditorScrollMargins {
  top: number;
  bottom: number;
}

/**
 * How far from the viewport edges an editor control must stay when the
 * browser scrolls it into view (keyboard focus, chapter jumps,
 * `scrollIntoView`): below the site header + banner (+ the 390 chapter
 * strip) and, while it shows, above the save bar.
 */
export function computeEditorScrollMargins({
  headerBottom,
  chapterNavHeight,
  chapterNavOnTop,
  saveBarHeight,
  saveBarVisible,
}: EditorScrollMarginsInput): EditorScrollMargins {
  const top = chapterNavOnTop
    ? headerBottom + chapterNavHeight + MOBILE_TOP_CLEARANCE_PX
    : headerBottom + DESKTOP_TOP_CLEARANCE_PX;
  const bottom = saveBarVisible ? saveBarHeight + SAVE_BAR_CLEARANCE_PX : 0;
  return { top, bottom };
}

function isDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DESKTOP_QUERY).matches
  );
}

function measure(
  headerBottom: number,
  chapterNav: HTMLElement | null,
  saveBar: HTMLElement | null,
  saveBarVisible: boolean
): EditorScrollMargins {
  return computeEditorScrollMargins({
    headerBottom,
    chapterNavHeight: chapterNav?.offsetHeight ?? 0,
    chapterNavOnTop: !isDesktop(),
    saveBarHeight: saveBar?.offsetHeight ?? 0,
    saveBarVisible,
  });
}

/** Inline style that publishes the margins to the editor content. */
export function editorScrollMarginStyle({
  top,
  bottom,
}: EditorScrollMargins): React.CSSProperties {
  return {
    [EDITOR_SCROLL_MARGIN_TOP_VAR]: `${top}px`,
    [EDITOR_SCROLL_MARGIN_BOTTOM_VAR]: `${bottom}px`,
  } as React.CSSProperties;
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
  { top: marginTop, bottom: marginBottom }: EditorScrollMargins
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
 * Reveals a control that received focus inside `content` but sits (partly)
 * under the sticky chrome. The scroll margins cover controls the browser
 * scrolls itself, but Chrome leaves a control that is still partly inside
 * the viewport where it is, even when that part is under the save bar (a
 * textarea at the bottom edge stayed hidden). Listens to native `focusin`,
 * so focus inside portalled popovers is ignored. Runs after the browser's
 * own focus scroll.
 *
 * It checks again whenever the margins change: when the Tab scroll itself
 * pushes the page header out of view, the save bar (and the bottom margin)
 * only appears after that first check, which left the control under the bar
 * (#1007 review). That re-check only applies while the focused control is
 * still at least partly in the viewport, so a user who scrolled away from it
 * is never pulled back.
 */
export function useKeepFocusClearOfChrome(
  content: HTMLElement | null,
  margins: EditorScrollMargins
): void {
  const { top: marginTop, bottom: marginBottom } = margins;
  // The focusin check runs a frame later: read the margins of that moment.
  const marginsRef = useRef<EditorScrollMargins>(margins);
  useEffect(() => {
    marginsRef.current = { top: marginTop, bottom: marginBottom };
  }, [marginTop, marginBottom]);

  useEffect(() => {
    if (!content || typeof window === 'undefined') return;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      window.requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        revealIfObscured(target, marginsRef.current);
      });
    };
    content.addEventListener('focusin', onFocusIn);
    return () => content.removeEventListener('focusin', onFocusIn);
  }, [content]);

  useEffect(() => {
    if (!content || typeof document === 'undefined') return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !content.contains(active)) return;
    const rect = active.getBoundingClientRect();
    const inViewport = rect.bottom > 0 && rect.top < window.innerHeight;
    if (!inViewport) return;
    revealIfObscured(active, { top: marginTop, bottom: marginBottom });
  }, [content, marginTop, marginBottom]);
}

/**
 * Keeps keyboard focus clear of the profile editor's sticky chrome (#1007,
 * WCAG 2.4.11 Focus Not Obscured). Returns the scroll margins the editor
 * content applies to every descendant (EDITOR_CONTENT_SCROLL_MARGIN_CLASSES):
 * the browser honours them whenever it scrolls a control into view, so Tab /
 * Shift+Tab and the chapter jumps land below the header, banner and chapter
 * strip and above the save bar.
 *
 * Scroll margins on the content, not `scroll-padding` on <html>: padding
 * also applies to the sticky chapter nav and save bar themselves, which sit
 * inside the padded edges, so tabbing through them made the page jump.
 *
 * Heights are measured, not hard-coded: the chapter strip grows with a
 * classic scrollbar and the save bar with the safe-area inset. They update on
 * resize and on nav / bar size changes. `headerBottom` (site header +
 * announcement banner) comes from the caller's `useFixedHeaderBottom`, the
 * one shared observer of `--banner-height` on <html>.
 */
export function useEditorScrollMargins({
  headerBottom,
  chapterNav,
  saveBar,
  saveBarVisible,
}: {
  headerBottom: number;
  chapterNav: HTMLElement | null;
  saveBar: HTMLElement | null;
  saveBarVisible: boolean;
}): EditorScrollMargins {
  const [margins, setMargins] = useState<EditorScrollMargins>(() =>
    computeEditorScrollMargins({
      headerBottom: 0,
      chapterNavHeight: 0,
      chapterNavOnTop: true,
      saveBarHeight: 0,
      saveBarVisible: false,
    })
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      const next = measure(headerBottom, chapterNav, saveBar, saveBarVisible);
      setMargins((prev) =>
        prev.top === next.top && prev.bottom === next.bottom ? prev : next
      );
    };
    update();

    window.addEventListener('resize', update);
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    if (chapterNav) resizeObserver?.observe(chapterNav);
    if (saveBar) resizeObserver?.observe(saveBar);

    return () => {
      window.removeEventListener('resize', update);
      resizeObserver?.disconnect();
    };
  }, [headerBottom, chapterNav, saveBar, saveBarVisible]);

  return margins;
}
