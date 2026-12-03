import { act, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PRIMARY_ACTIVE_BG_CLASS } from '@/components/ui/button';
import { useFixedHeaderBottom } from '@/hooks/useFixedHeaderBottom';
import { useScrolledPast } from '@/hooks/useScrolledPast';

import { EditPageHeader, EditSaveBar } from './EditPageHeader';

describe('EditPageHeader (#959, #1007)', () => {
  it('shows only the page title: no role subtitle, no back arrow, not sticky', () => {
    const { container } = render(
      <EditPageHeader isSaving={false} onBack={vi.fn()} isMentor={false} />
    );

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('編輯個人資訊');
    expect(screen.queryByText('學員個人資料')).not.toBeInTheDocument();
    expect(container.querySelector('svg.lucide-chevron-left')).toBeNull();

    const header = screen.getByTestId('edit-page-header');
    expect(header).not.toHaveClass('sticky');
    // 390px: 20px title that wraps instead of truncating to 「編輯個…」.
    expect(heading).toHaveClass('text-xl', 'sm:text-2xl', 'font-semibold');
    expect(heading).not.toHaveClass('truncate');
    // 28px vertical padding on desktop (header height 101).
    expect(header.firstElementChild).toHaveClass('sm:py-7');
  });

  it('renders the Design Hub v25 cancel / save pair (44px, 14px / 400 on every width) and wires the handlers', () => {
    const onBack = vi.fn();
    render(
      <EditPageHeader isSaving={false} onBack={onBack} isMentor={false} />
    );

    const cancel = screen.getByRole('button', { name: '取消' });
    const save = screen.getByRole('button', { name: '儲存變更' });
    // v25 .mp-edit-actions: 44px / 14px / 400 at 390 and 1280; 取消 76 x 44
    // (16px padding, #474D57), 儲存變更 96 x 44 (shared 20px padding).
    for (const button of [cancel, save]) {
      expect(button).toHaveClass('h-11', 'text-sm', 'min-w-[76px]');
      for (const old of [
        'h-12',
        'sm:h-11',
        'text-13',
        'sm:min-w-[88px]',
        'font-medium',
      ]) {
        expect(button).not.toHaveClass(old);
      }
    }
    expect(cancel).toHaveClass('px-4', 'text-text-secondary');
    expect(save).toHaveClass('px-5', 'font-normal');
    expect(save).toHaveAttribute('type', 'submit');
    expect(save).toHaveAttribute('form', 'edit-profile-form');
    expect(save).toBeEnabled();

    fireEvent.click(cancel);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows the Mentor edit title with the same 儲存變更 CTA', () => {
    render(
      <EditPageHeader isSaving={false} onBack={vi.fn()} isMentor={true} />
    );
    expect(
      screen.getByRole('heading', { name: '編輯導師資料' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '儲存變更' })
    ).toBeInTheDocument();
    expect(screen.queryByText('導師個人資料')).not.toBeInTheDocument();
  });

  it('disables both buttons while saving', () => {
    render(<EditPageHeader isSaving={true} onBack={vi.fn()} />);
    expect(screen.getByRole('button', { name: '取消' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /儲存中/ })).toBeDisabled();
  });
});

// #1010 (Design Hub v25): the save buttons use the shared primary Button -
// light teal, white text, 16px radius - instead of the old brand-500 override.
describe('EditPageHeader / EditSaveBar primary save button (#1010)', () => {
  function expectSharedPrimary(save: HTMLElement) {
    expect(save).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'rounded-2xl',
      'hover:bg-brand-600',
      PRIMARY_ACTIVE_BG_CLASS,
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0'
    );
    for (const old of ['bg-brand-500', 'text-text-primary', 'rounded-md']) {
      expect(save).not.toHaveClass(old);
    }
  }

  it('header and save bar render the shared primary look', () => {
    render(
      <>
        <EditPageHeader isSaving={false} onBack={vi.fn()} />
        <EditSaveBar visible={true} isSaving={false} onBack={vi.fn()} />
      </>
    );
    const saves = screen.getAllByRole('button', { name: '儲存變更' });
    expect(saves).toHaveLength(2);
    saves.forEach(expectSharedPrimary);
  });

  it('keeps the busy 儲存中 button in the primary fill (aria-busy) while saving', () => {
    render(
      <>
        <EditPageHeader isSaving={true} onBack={vi.fn()} />
        <EditSaveBar visible={true} isSaving={true} onBack={vi.fn()} />
      </>
    );
    for (const save of screen.getAllByRole('button', { name: /儲存中/ })) {
      expect(save).toHaveAttribute('aria-busy', 'true');
      expectSharedPrimary(save);
    }
    // Only busy while saving; a merely disabled submit uses the pale fill.
  });

  it('is not busy when only submitDisabled', () => {
    render(<EditPageHeader isSaving={false} submitDisabled onBack={vi.fn()} />);
    expect(
      screen.getByRole('button', { name: '儲存變更' })
    ).not.toHaveAttribute('aria-busy');
  });
});

describe('EditSaveBar (#1007)', () => {
  it('is collapsed, hidden from assistive tech and out of the tab order while not visible', () => {
    render(<EditSaveBar visible={false} isSaving={false} onBack={vi.fn()} />);

    const bar = screen.getByTestId('edit-save-bar');
    expect(bar).toHaveAttribute('data-visible', 'false');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar).toHaveClass('max-h-0', 'opacity-0', 'translate-y-full');
    expect(screen.queryByRole('button', { name: '儲存變更' })).toBeNull();
    for (const button of Array.from(bar.querySelectorAll('button'))) {
      expect(button).toHaveAttribute('tabindex', '-1');
    }
  });

  it('slides in with the design shadow / animation and uses the same handlers when visible', () => {
    const onBack = vi.fn();
    render(<EditSaveBar visible={true} isSaving={false} onBack={onBack} />);

    const bar = screen.getByTestId('edit-save-bar');
    expect(bar).toHaveAttribute('data-visible', 'true');
    expect(bar).not.toHaveAttribute('aria-hidden');
    expect(bar).toHaveClass(
      'sticky',
      'bottom-0',
      'border-t',
      'shadow-save-bar',
      // Tailwind v4 translate-y-* sets the `translate` property.
      'transition-[translate,opacity]',
      'duration-200',
      'motion-reduce:transition-none',
      'opacity-100',
      'translate-y-0'
    );
    // 68px tall on desktop, 64px on mobile.
    expect(bar.firstElementChild).toHaveClass('h-16', 'md:h-[68px]');
    expect(screen.getByText('編輯個人資訊')).toHaveClass('hidden', 'md:inline');

    const cancel = screen.getByRole('button', { name: '取消' });
    const save = screen.getByRole('button', { name: '儲存變更' });
    // Mobile: 取消 fixed 96px, 儲存 fills the rest.
    expect(cancel).toHaveClass('w-24', 'shrink-0');
    expect(save).toHaveClass('flex-1', 'md:flex-none');
    // v25 save bar: same 44px / 14px / 400 pair, 76px minimum from md.
    for (const button of [cancel, save]) {
      expect(button).toHaveClass('h-11', 'text-sm', 'md:min-w-[76px]');
      expect(button).not.toHaveClass('font-medium');
      expect(button).not.toHaveClass('md:min-w-[88px]');
    }
    expect(save).toHaveAttribute('type', 'submit');
    expect(save).toHaveAttribute('form', 'edit-profile-form');

    fireEvent.click(cancel);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('respects saving and submitDisabled state', () => {
    const { rerender } = render(
      <EditSaveBar
        visible={true}
        isSaving={false}
        submitDisabled={true}
        onBack={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: '儲存變更' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '取消' })).toBeEnabled();

    rerender(<EditSaveBar visible={true} isSaving={true} onBack={vi.fn()} />);
    expect(screen.getByRole('button', { name: /儲存中/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: '取消' })).toBeDisabled();
  });
});

describe('useScrolledPast + EditSaveBar', () => {
  type ObserverCallback = (
    entries: Partial<IntersectionObserverEntry>[]
  ) => void;
  let callback: ObserverCallback | null = null;
  let observedOptions: IntersectionObserverInit | undefined;
  const disconnect = vi.fn();
  const original = globalThis.IntersectionObserver;

  beforeEach(() => {
    callback = null;
    disconnect.mockClear();
    class MockIntersectionObserver {
      constructor(cb: ObserverCallback, options?: IntersectionObserverInit) {
        callback = cb;
        observedOptions = options;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnect;
    }
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    globalThis.IntersectionObserver = original;
  });

  function Page() {
    const [header, setHeader] = useState<HTMLElement | null>(null);
    const visible = useScrolledPast(header, useFixedHeaderBottom());
    return (
      <div>
        <EditPageHeader ref={setHeader} isSaving={false} onBack={vi.fn()} />
        <EditSaveBar visible={visible} isSaving={false} onBack={vi.fn()} />
      </div>
    );
  }

  it('shows the bar after the header scrolls out of view and hides it again on the way back', () => {
    const { unmount } = render(<Page />);
    const bar = screen.getByTestId('edit-save-bar');
    expect(bar).toHaveAttribute('data-visible', 'false');
    expect(observedOptions?.rootMargin).toBe('-70px 0px 0px 0px');

    act(() => {
      callback?.([
        {
          isIntersecting: false,
          boundingClientRect: { top: -60, bottom: 40 } as DOMRectReadOnly,
          rootBounds: { top: 70 } as DOMRectReadOnly,
        },
      ]);
    });
    expect(bar).toHaveAttribute('data-visible', 'true');

    act(() => {
      callback?.([
        {
          isIntersecting: true,
          boundingClientRect: { top: 70, bottom: 171 } as DOMRectReadOnly,
          rootBounds: { top: 70 } as DOMRectReadOnly,
        },
      ]);
    });
    expect(bar).toHaveAttribute('data-visible', 'false');

    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});
