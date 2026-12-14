import { fireEvent, render, screen } from '@testing-library/react';
import { UserRound } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StepFormShell } from './StepFormShell';
import { StepHeading } from './StepHeading';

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
    // Prototype (#1015): finished and current segments share one fill,
    // upcoming ones are the border grey.
    expect(screen.getByTestId('step-segment-identity')).toHaveClass(
      'bg-brand-500'
    );
    expect(screen.getByTestId('step-segment-basic')).toHaveClass(
      'bg-brand-500'
    );
    expect(screen.getByTestId('step-segment-links')).toHaveClass(
      'bg-background-border'
    );
  });

  describe('custom heading slot (#1021)', () => {
    it('replaces the centered title and the greeting, and keeps the default when unset', () => {
      const { rerender } = render(
        <StepFormShell
          steps={steps}
          currentIndex={1}
          greeting="Hi Jack"
          onPrev={vi.fn()}
          onNext={vi.fn()}
          heading={<StepHeading title="你想探索什麼職位？" />}
        >
          <p>content</p>
        </StepFormShell>
      );
      expect(
        screen.getByRole('heading', { level: 2, name: '你想探索什麼職位？' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: '基本資料' })
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Hi Jack')).not.toBeInTheDocument();

      rerender(
        <StepFormShell
          steps={steps}
          currentIndex={1}
          greeting="Hi Jack"
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );
      expect(screen.getByText('Hi Jack')).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 2, name: '基本資料' })
      ).toHaveClass('text-center');
    });

    it('moves focus to the custom heading when the step changes', () => {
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
      rerender(
        <StepFormShell
          steps={steps}
          currentIndex={1}
          onPrev={vi.fn()}
          onNext={vi.fn()}
          heading={<StepHeading title="交流偏好" />}
        >
          <p>content</p>
        </StepFormShell>
      );
      expect(screen.getByRole('heading', { name: '交流偏好' })).toHaveFocus();
    });

    it('StepHeading is left-aligned, 500 weight, with the red * outside the name, an inline aside and a subtitle', () => {
      render(
        <StepHeading
          id="h"
          title="你想探索什麼職位？"
          required
          aside={<span>已選 0 / 10</span>}
          subtitle="可複選"
        />
      );
      const title = screen.getByRole('heading', { name: '你想探索什麼職位？' });
      expect(title).toHaveAttribute('id', 'h');
      expect(title).not.toHaveClass('text-center');
      expect(title).toHaveClass('text-22', 'font-medium', '@3xl:text-28');
      expect(title.querySelector('[aria-hidden="true"]')).toHaveTextContent(
        '*'
      );
      expect(screen.getByText('已選 0 / 10').parentElement).toBe(
        title.parentElement
      );
      expect(screen.getByText('可複選')).toHaveClass('text-text-secondary');
    });
  });

  describe('progress bar matches the Bonny 12/09 prototype (#1015)', () => {
    it('draws 4px segments with an 8px gap and a 200ms colour transition that reduced motion turns off', () => {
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
      const segment = screen.getByTestId('step-segment-basic');
      expect(segment).toHaveClass(
        'h-1',
        'flex-1',
        'rounded-full',
        'transition-colors',
        'duration-200',
        'motion-reduce:transition-none'
      );
      expect(segment.parentElement).toHaveClass('flex', 'gap-2');
    });

    it('shows the compact caption with the step count above the segments', () => {
      render(
        <StepFormShell
          steps={[
            { id: 'a', title: '個人資料', progressLabel: '頭像與姓名' },
            { id: 'b', title: '職涯背景', progressLabel: '年資與產業' },
          ]}
          currentIndex={1}
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );
      const caption = screen.getByTestId('step-progress-caption');
      expect(caption).toHaveTextContent('年資與產業');
      expect(caption).toHaveTextContent('2 / 2');
      expect(caption).toHaveClass('text-13', 'font-medium');
    });

    it('lists every step in the desktop stepper: number box, done check, current icon', () => {
      render(
        <StepFormShell
          steps={[
            { id: 'a', title: '個人資料', label: '個人資料' },
            { id: 'b', title: '職涯背景', label: '職涯背景' },
            { id: 'c', title: '探索職位', label: '探索職位' },
          ]}
          currentIndex={1}
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );
      const done = screen.getByTestId('step-stepper-a');
      const current = screen.getByTestId('step-stepper-b');
      const upcoming = screen.getByTestId('step-stepper-c');
      expect(done).toHaveAttribute('data-state', 'complete');
      expect(current).toHaveAttribute('data-state', 'current');
      expect(current).toHaveAttribute('aria-current', 'step');
      expect(upcoming).toHaveAttribute('data-state', 'upcoming');
      expect(done).not.toHaveAttribute('aria-current');

      const box = (el: HTMLElement) =>
        el.querySelector('[data-testid="step-stepper-number"]') as HTMLElement;
      for (const el of [done, current, upcoming]) {
        expect(box(el)).toHaveClass('size-7', 'rounded-lg');
      }
      expect(box(done)).toHaveClass('bg-brand-500', 'text-text-white');
      expect(box(done).querySelector('svg')).not.toBeNull();
      expect(box(current)).toHaveClass('bg-brand-500', 'text-text-white');
      expect(box(upcoming)).toHaveClass(
        'bg-background-bottom',
        'text-text-secondary'
      );
      expect(box(upcoming)).toHaveTextContent('3');
      expect(current).toHaveClass('text-brand-700', 'font-medium');
      expect(upcoming).toHaveClass('text-text-secondary');
    });

    it('shows a step icon in the current stepper box when the step has one', () => {
      render(
        <StepFormShell
          steps={[
            { id: 'a', title: '一', icon: UserRound },
            { id: 'b', title: '二' },
          ]}
          currentIndex={0}
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );
      const box = screen
        .getByTestId('step-stepper-a')
        .querySelector('[data-testid="step-stepper-number"]') as HTMLElement;
      expect(box.querySelector('svg')).not.toBeNull();
      expect(box).not.toHaveTextContent('1');
    });

    it('switches between the stepper (wide card) and the segments (narrow card) with a container query', () => {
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
      // The CARD (not the page section) is the size container, so the switch
      // follows the card content width like the prototype (#1015).
      const card = screen.getByTestId('step-form-card');
      expect(card).toHaveClass('@container');
      expect(card.parentElement).not.toHaveClass('@container');
      expect(card).toContainElement(screen.getByTestId('step-progress-rail'));
      const stepper = screen.getByTestId('step-stepper');
      expect(stepper).toHaveClass('hidden', '@3xl:flex');
      const compact = screen.getByTestId('step-progress-compact');
      expect(compact).toHaveClass('@3xl:hidden');
      expect(screen.getByTestId('step-progress-rail')).toHaveClass(
        'h-[72px]',
        '@3xl:h-[84px]',
        '@3xl:border-b'
      );
    });
  });

  describe('card width matches the prototype (#1015)', () => {
    it('uses one 928px (58rem) card for every step, with a 672px (42rem) content column', () => {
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
      for (const index of [0, 1, 2]) {
        rerender(
          <StepFormShell
            steps={steps}
            currentIndex={index}
            onPrev={vi.fn()}
            onNext={vi.fn()}
          >
            <p>content</p>
          </StepFormShell>
        );
        const card = screen.getByTestId('step-form-card');
        expect(card).toHaveClass(
          'max-w-[58rem]',
          'rounded-2xl',
          'border',
          'shadow-onboarding-card'
        );
        expect(card).toHaveClass('px-[clamp(24px,5.5vw,48px)]');
        expect(card).not.toHaveClass('max-w-[760px]');
        expect(screen.getByTestId('step-form-page')).toHaveClass(
          'max-w-2xl',
          'mx-auto'
        );
      }
    });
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
    // Step change (#1015): 140ms opacity crossfade, only when motion is OK.
    expect(first).toHaveClass('motion-safe:animate-step-crossfade');
    expect(first).not.toHaveClass('animate-step-crossfade');
    expect(first).not.toHaveClass('motion-safe:animate-in');
    expect(first).not.toHaveClass('motion-safe:slide-in-from-bottom-2');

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
