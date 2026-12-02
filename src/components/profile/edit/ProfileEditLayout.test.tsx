import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  EDIT_PROFILE_FORM_ID,
  EDITOR_CONTENT_SCROLL_MARGIN_CLASSES,
} from './editorLayout';
import { ProfileEditLayout } from './ProfileEditLayout';

describe('ProfileEditLayout (#1007)', () => {
  type ObserverCallback = (
    entries: Partial<IntersectionObserverEntry>[]
  ) => void;
  // Both the save bar trigger (useScrolledPast) and the chapter nav observe
  // with an IntersectionObserver; the nav's area ends at -60% of the root.
  let observers: { cb: ObserverCallback; rootMargin?: string }[] = [];
  const latest = (nav: boolean) =>
    observers
      .filter((o) => (o.rootMargin?.includes('%') ?? false) === nav)
      .at(-1);
  const scrollCallback = (entries: Partial<IntersectionObserverEntry>[]) =>
    latest(false)?.cb(entries);
  const original = globalThis.IntersectionObserver;

  beforeEach(() => {
    observers = [];
    class MockIntersectionObserver {
      constructor(cb: ObserverCallback, options?: IntersectionObserverInit) {
        observers.push({ cb, rootMargin: options?.rootMargin });
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    // Unmount first: clearing the banner variable must not re-render.
    cleanup();
    globalThis.IntersectionObserver = original;
    document.documentElement.style.removeProperty('--banner-height');
    vi.restoreAllMocks();
  });

  // #1007 review: one live header bottom for the save bar trigger, the
  // scroll margins and the chapter nav's active area (no per-hook
  // MutationObserver, no one-off measuring in the nav).
  it('feeds the announcement banner height to the save bar trigger, the scroll margins and the chapter nav through one observer', async () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    renderLayout();
    const content = screen.getByTestId('profile-edit-content');
    const htmlObservers = observe.mock.calls.filter(
      ([target]) => target === document.documentElement
    );
    expect(htmlObservers).toHaveLength(1);
    // jsdom: 70px header, 0px nav height, + 3px air.
    expect(content.style.getPropertyValue('--editor-scroll-margin-top')).toBe(
      '73px'
    );
    expect(latest(false)?.rootMargin).toBe('-70px 0px 0px 0px');
    expect(latest(true)?.rootMargin).toBe('-81px 0px -60% 0px');

    await act(async () => {
      document.documentElement.style.setProperty('--banner-height', '40px');
      await Promise.resolve();
    });

    expect(content.style.getPropertyValue('--editor-scroll-margin-top')).toBe(
      '113px'
    );
    expect(latest(false)?.rootMargin).toBe('-110px 0px 0px 0px');
    expect(latest(true)?.rootMargin).toBe('-121px 0px -60% 0px');
  });

  function renderLayout(onBack = vi.fn(), isSaving = false) {
    render(
      <ProfileEditLayout isMentor={false} isSaving={isSaving} onBack={onBack}>
        <form id={EDIT_PROFILE_FORM_ID} data-testid="editor-form" />
      </ProfileEditLayout>
    );
    return onBack;
  }

  it('renders header, shell with chapter nav + form, and the save bar last', () => {
    renderLayout();

    const header = screen.getByTestId('edit-page-header');
    const shell = screen.getByTestId('profile-edit-shell');
    const saveBar = screen.getByTestId('edit-save-bar');
    expect(shell).toContainElement(
      screen.getByTestId('profile-edit-chapter-nav')
    );
    expect(shell).toContainElement(screen.getByTestId('editor-form'));
    expect(
      header.compareDocumentPosition(shell) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      shell.compareDocumentPosition(saveBar) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(saveBar).toHaveAttribute('data-visible', 'false');
  });

  it('shows the save bar once the header scrolls away and wires the same handlers', () => {
    const onBack = renderLayout();

    act(() => {
      scrollCallback([
        {
          isIntersecting: false,
          boundingClientRect: { top: -60, bottom: 40 } as DOMRectReadOnly,
          rootBounds: { top: 70 } as DOMRectReadOnly,
        },
      ]);
    });

    const saveBar = screen.getByTestId('edit-save-bar');
    expect(saveBar).toHaveAttribute('data-visible', 'true');
    for (const button of screen.getAllByRole('button', { name: '儲存變更' })) {
      expect(button).toHaveAttribute('form', EDIT_PROFILE_FORM_ID);
    }
    for (const button of screen.getAllByRole('button', { name: '取消' })) {
      fireEvent.click(button);
    }
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  // WCAG 2.4.11: Tab / Shift+Tab must not leave focus under the sticky
  // chapter nav or the bottom save bar (#1007).
  it('gives the editor content the sticky-chrome scroll margins, the bottom one only with the save bar', () => {
    render(
      <ProfileEditLayout isMentor={false} isSaving={false} onBack={vi.fn()}>
        <form id={EDIT_PROFILE_FORM_ID} />
      </ProfileEditLayout>
    );
    const content = screen.getByTestId('profile-edit-content');
    expect(content).toHaveClass(
      ...EDITOR_CONTENT_SCROLL_MARGIN_CLASSES.split(' ')
    );
    // The nav and save bar are outside it: tabbing through them must not
    // scroll the page.
    expect(content).not.toContainElement(
      screen.getByTestId('profile-edit-chapter-nav')
    );
    expect(content).not.toContainElement(screen.getByTestId('edit-save-bar'));
    expect(
      content.style.getPropertyValue('--editor-scroll-margin-top')
    ).toMatch(/^\d+px$/);
    expect(
      content.style.getPropertyValue('--editor-scroll-margin-bottom')
    ).toBe('0px');

    act(() => {
      scrollCallback([
        {
          isIntersecting: false,
          boundingClientRect: { top: -60, bottom: 40 } as DOMRectReadOnly,
          rootBounds: { top: 70 } as DOMRectReadOnly,
        },
      ]);
    });
    // jsdom has no layout (save bar height 0), so only the 8px clearance.
    expect(
      content.style.getPropertyValue('--editor-scroll-margin-bottom')
    ).toBe('8px');
    expect(document.documentElement.style.scrollPaddingTop).toBe('');
  });
});
