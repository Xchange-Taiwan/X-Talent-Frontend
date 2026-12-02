import { act, fireEvent, render, screen } from '@testing-library/react';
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
  let callback: ObserverCallback | null = null;
  const original = globalThis.IntersectionObserver;

  beforeEach(() => {
    callback = null;
    class MockIntersectionObserver {
      constructor(cb: ObserverCallback) {
        callback = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    globalThis.IntersectionObserver = original;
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
      callback?.([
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
      callback?.([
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
