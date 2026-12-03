import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StepFormShell } from './StepFormShell';

const steps = [
  { id: 'identity', title: '身分資料' },
  { id: 'basic', title: '基本資料' },
  { id: 'links', title: '個人連結' },
];

describe('StepFormShell', () => {
  it('renders the current step title and marks progress segments', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );

    expect(
      screen.getByRole('heading', { level: 2, name: '基本資料' })
    ).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', { name: '資料建立進度' });
    expect(progress).toHaveAttribute('aria-valuenow', '2');
    expect(progress).toHaveAttribute('aria-valuemax', '3');
    expect(progress).toHaveAttribute(
      'aria-valuetext',
      '第 2 步，共 3 步：基本資料'
    );
    expect(screen.getByTestId('step-segment-identity')).toHaveAttribute(
      'data-state',
      'complete'
    );
    expect(screen.getByTestId('step-segment-basic')).toHaveAttribute(
      'data-state',
      'current'
    );
    expect(screen.getByTestId('step-segment-links')).toHaveAttribute(
      'data-state',
      'upcoming'
    );
    // Completed, current and upcoming segments are visually distinct.
    expect(screen.getByTestId('step-segment-identity')).toHaveClass(
      'bg-brand-200'
    );
    expect(screen.getByTestId('step-segment-basic')).toHaveClass(
      'bg-brand-600'
    );
    expect(screen.getByTestId('step-segment-links')).toHaveClass(
      'bg-background-border'
    );
  });

  it('re-mounts the page content with an enter animation on step change', () => {
    const { rerender } = render(
      <StepFormShell
        steps={steps}
        currentIndex={0}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    const first = screen.getByTestId('step-form-page');
    expect(first).toHaveClass('motion-safe:animate-in');

    rerender(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(screen.getByTestId('step-form-page')).not.toBe(first);
  });

  it('shows 下一步 before the last step and 完成建立 on the last step', () => {
    const { rerender } = render(
      <StepFormShell
        steps={steps}
        currentIndex={0}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(screen.getByRole('button', { name: '下一步' })).toBeInTheDocument();

    rerender(
      <StepFormShell
        steps={steps}
        currentIndex={2}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(
      screen.getByRole('button', { name: '完成建立' })
    ).toBeInTheDocument();
  });

  it('calls the handlers and never submits a surrounding form', () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <StepFormShell
          steps={steps}
          currentIndex={1}
          onPrev={onPrev}
          onNext={onNext}
        >
          <p>content</p>
        </StepFormShell>
      </form>
    );

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables both actions and shows a saving label while submitting', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={2}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        isSubmitting
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(screen.getByRole('button', { name: '上一步' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /儲存中/ })).toBeDisabled();
  });

  it('can hide 上一步 when there is nothing to go back to; the primary action then fills the row on mobile', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={0}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        showPrev={false}
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(
      screen.queryByRole('button', { name: '上一步' })
    ).not.toBeInTheDocument();
    const next = screen.getByRole('button', { name: '下一步' });
    expect(next).toHaveClass('flex-1', 'sm:flex-none', 'sm:ml-auto');
    // No empty placeholder next to it.
    expect(next.parentElement?.children).toHaveLength(1);
  });

  it('lets the primary action fill the row on mobile and sit right-aligned from sm up (prototype parity)', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    const next = screen.getByRole('button', { name: '下一步' });
    expect(next).toHaveClass('flex-1', 'sm:flex-none', 'sm:min-w-[200px]');
    expect(next).not.toHaveClass('sm:ml-auto');
    expect(screen.getByRole('button', { name: '上一步' })).toHaveClass(
      'shrink-0'
    );
  });

  it('renders the optional greeting centered in brand-700, 14px 500, 4px above the title (#1005)', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        greeting="Hi Jack"
      >
        <p>content</p>
      </StepFormShell>
    );
    const greeting = screen.getByText('Hi Jack');
    expect(greeting).toHaveClass(
      'text-center',
      'text-sm',
      'font-medium',
      'text-brand-700',
      'mb-1'
    );
  });

  it('has no eyebrow line above the greeting or title (#1005)', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(screen.queryByText('建立導師資料')).not.toBeInTheDocument();
    expect(screen.queryByText('歡迎加入 X-Talent')).not.toBeInTheDocument();
  });

  it('centers the step title: 24px on mobile, 26.88px from sm, bold with .025em tracking (#1005)', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={0}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    const title = screen.getByRole('heading', { level: 2, name: '身分資料' });
    expect(title).toHaveClass(
      'text-center',
      'text-2xl',
      'sm:text-[26.88px]',
      'font-bold',
      'tracking-wide'
    );
    expect(title).not.toHaveClass('font-semibold');
    expect(title).not.toHaveClass('sm:text-3xl');
    expect(title).toHaveAttribute('tabindex', '-1');
  });

  it('uses the shared primary button: v25 light teal fill, white 14px 400 text, brand-600 hover (#1005, #1010)', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );
    const next = screen.getByRole('button', { name: '下一步' });
    expect(next).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'hover:bg-brand-600',
      'text-sm',
      'font-normal'
    );
    expect(next).not.toHaveClass('bg-brand-500');
    expect(next).not.toHaveClass('text-text-primary');
    // Keyboard focus: one 2px ring straight outside the button, no white
    // offset band (a double ring fails the visual gate).
    expect(next).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0'
    );
    expect(next).not.toHaveClass('focus-visible:ring-offset-2');
    expect(next).not.toHaveClass('focus-visible:ring-ring');
    // Same treatment for 完成建立 on the last step.
  });

  it('keeps the saving state readable: full-opacity light teal with white text', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={2}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        isSubmitting
      >
        <p>content</p>
      </StepFormShell>
    );
    const saving = screen.getByRole('button', { name: /儲存中/ });
    expect(saving).toHaveClass(
      'bg-action-primary',
      'text-text-white',
      'disabled:opacity-100',
      // Shared primary busy state (#1010): disabled + aria-busy keeps the
      // normal fill instead of the pale disabled teal.
      'aria-busy:disabled:bg-action-primary'
    );
    expect(saving).toHaveAttribute('aria-busy', 'true');
  });

  describe('scrolling on step change (#1003)', () => {
    let scrollTo: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      scrollTo = vi.fn();
      window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
      Object.defineProperty(window, 'scrollY', {
        configurable: true,
        value: 900,
      });
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: 800,
      });
      document.documentElement.style.removeProperty('--banner-height');
    });

    afterEach(() => {
      vi.restoreAllMocks();
      document.documentElement.style.removeProperty('--banner-height');
    });

    function mockCardTop(top: number) {
      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        const isCard = this.dataset.testid === 'step-form-card';
        const y = isCard ? top : 0;
        return {
          top: y,
          bottom: y + 10,
          left: 0,
          right: 0,
          width: 0,
          height: 10,
          x: 0,
          y,
          toJSON: () => ({}),
        } as DOMRect;
      });
    }

    const renderAt = (index: number) => (
      <StepFormShell
        steps={steps}
        currentIndex={index}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <p>content</p>
      </StepFormShell>
    );

    it('does not scroll or steal focus on the first render', () => {
      mockCardTop(-500);
      render(renderAt(0));
      expect(scrollTo).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(document.body);
    });

    it('scrolls the card top (with the progress bar) below header + banner + 16px after 下一步 and 上一步', () => {
      document.documentElement.style.setProperty('--banner-height', '44px');
      mockCardTop(-500);
      const { rerender } = render(renderAt(0));

      rerender(renderAt(1));
      expect(scrollTo).toHaveBeenLastCalledWith(
        expect.objectContaining({ top: 900 - 500 - (70 + 44 + 16) })
      );
      const card = screen.getByTestId('step-form-card');
      expect(card).toContainElement(screen.getByRole('progressbar'));

      rerender(renderAt(0));
      expect(scrollTo).toHaveBeenCalledTimes(2);
    });

    it('does not scroll when the card top is already visible below the header', () => {
      mockCardTop(120);
      const { rerender } = render(renderAt(0));
      rerender(renderAt(1));
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('leaves scroll and focus to the caller when skipStepReveal is set for this step change (jump back to an invalid field)', () => {
      mockCardTop(-500);
      const shell = (index: number, skip: boolean) => (
        <StepFormShell
          steps={steps}
          currentIndex={index}
          onPrev={vi.fn()}
          onNext={vi.fn()}
          skipStepReveal={skip}
        >
          <p>content</p>
        </StepFormShell>
      );
      const { rerender } = render(shell(2, false));
      rerender(shell(0, true));
      expect(scrollTo).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', { level: 2, name: '身分資料' })
      ).not.toHaveFocus();
      // Clearing the flag later (same step) does not trigger a late reveal.
      rerender(shell(0, false));
      expect(scrollTo).not.toHaveBeenCalled();
      // The next ordinary step change reveals the card again.
      rerender(shell(1, false));
      expect(scrollTo).toHaveBeenCalledTimes(1);
    });

    it('marks the animated step content so reveals can measure its settled position', () => {
      render(renderAt(1));
      expect(screen.getByTestId('step-form-page')).toHaveAttribute(
        'data-step-content'
      );
    });
    it('moves focus to the new step title without letting the browser scroll', () => {
      mockCardTop(-500);
      const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
      const { rerender } = render(renderAt(0));
      rerender(renderAt(1));
      const title = screen.getByRole('heading', { level: 2, name: '基本資料' });
      expect(document.activeElement).toBe(title);
      expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    });
  });
});
