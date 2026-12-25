import { act, fireEvent, render, screen } from '@testing-library/react';
import { UserRound } from 'lucide-react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getAnalyticsClickPayloadFromElement,
  trackButtonClick,
} from '@/lib/analytics';
import { firePointer } from '@/test/pointerEvents';

import { StepFormShell } from './StepFormShell';
import { StepHeading } from './StepHeading';

vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackButtonClick: vi.fn(),
}));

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

  it('scrolls a textarea fully into view when it is reached with Tab only (#1060)', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
      >
        <input aria-label="name" />
        <textarea aria-label="about" />
      </StepFormShell>
    );
    const about = screen.getByRole('textbox', { name: 'about' });
    const name = screen.getByRole('textbox', { name: 'name' });
    const scrollArea = screen.getByTestId('step-form-scroll');
    const rect = (top: number, bottom: number) => () =>
      ({ top, bottom }) as DOMRect;
    // 40px of the field is below the visible box (100–500).
    scrollArea.getBoundingClientRect = rect(100, 500);
    about.getBoundingClientRect = rect(420, 540);
    name.getBoundingClientRect = rect(420, 540);

    fireEvent.keyUp(about, { key: 'a' });
    fireEvent.click(about);
    fireEvent.keyUp(name, { key: 'Tab' });
    expect(scrollArea.scrollTop).toBe(0);

    // The 40px plus 16px of air for the focus ring.
    fireEvent.keyUp(about, { key: 'Tab' });
    expect(scrollArea.scrollTop).toBe(56);

    // Shift+Tab back up to a field whose top 30px are hidden.
    scrollArea.scrollTop = 100;
    about.getBoundingClientRect = rect(70, 190);
    fireEvent.keyUp(about, { key: 'Tab', shiftKey: true });
    expect(scrollArea.scrollTop).toBe(54);
  });

  describe('custom heading slot (#1021)', () => {
    it('replaces the default step title, and shows it when unset', () => {
      const { rerender } = render(
        <StepFormShell
          steps={steps}
          currentIndex={1}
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
      expect(
        screen.getByRole('heading', { level: 2, name: '基本資料' })
      ).toBeInTheDocument();
    });

    it('warns in development when the heading has no [data-step-heading] element', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { rerender } = render(
        <StepFormShell
          steps={steps}
          currentIndex={0}
          heading={<h2>自訂標題</h2>}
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
          heading={<h2>自訂標題</h2>}
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('data-step-heading')
      );
      warn.mockRestore();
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
        // The rail height lives in one place: the frame's --step-rail grid row
        // (72px, 84px from a 48rem card, 48px on very short screens). The rail
        // only fills it; the divider shows with the stepper.
        'self-stretch',
        '@3xl:border-b'
      );
      expect(screen.getByTestId('step-progress-rail').className).not.toMatch(
        /(^|\s)(@3xl:)?h-/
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
        // 24px side padding on mobile growing to 48px (one variable, also used
        // by the scroll area's bleed).
        expect(card).toHaveClass('px-[var(--step-inset)]');
        expect(card.className).toContain(
          '[--step-inset:clamp(24px,5.5vw,48px)]'
        );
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

  it('can hide 上一步 when there is nothing to go back to; the primary action then sits at the right end', () => {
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
    expect(next).toHaveClass('ml-auto');
    // No empty placeholder next to it.
    expect(next.parentElement?.children).toHaveLength(1);
  });

  describe('button row matches the Bonny prototype (#1020)', () => {
    const renderRow = (index = 1) =>
      render(
        <StepFormShell
          steps={steps}
          currentIndex={index}
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );

    it('has a 1px divider above it and pushes 上一步 and 下一步 together to the right once the card is >= 48rem', () => {
      renderRow();
      const row = screen.getByTestId('step-form-actions');
      expect(row).toHaveClass(
        'border-t',
        'border-background-border',
        'flex',
        'items-center',
        '@3xl:justify-end',
        'gap-3'
      );
      // Narrow card (phones): the two buttons sit at the two ends of the row.
      expect(row).toHaveClass('justify-between');
      expect(row).toContainElement(
        screen.getByRole('button', { name: '上一步' })
      );
      expect(row).toContainElement(
        screen.getByRole('button', { name: '下一步' })
      );
    });

    it('draws both buttons narrow: 76px minimum with 20px side padding, no 200px primary button', () => {
      renderRow();
      for (const name of ['上一步', '下一步']) {
        const button = screen.getByRole('button', { name });
        expect(button).toHaveClass('min-w-[76px]', 'px-5', 'shrink-0');
      }
      const next = screen.getByRole('button', { name: '下一步' });
      expect(next).not.toHaveClass('sm:min-w-[200px]');
      expect(next).not.toHaveClass('flex-1');
      expect(next).not.toHaveClass('ml-auto');
    });

    it('keeps the default 44px / 14px buttons unless the caller opts into actionSize="large"', () => {
      renderRow();
      for (const name of ['上一步', '下一步']) {
        const button = screen.getByRole('button', { name });
        expect(button.className).not.toContain('@max-3xl:h-12');
        expect(button.className).not.toContain('@max-3xl:text-base');
      }
    });

    it('actionSize="large" gives 上一步, 下一步 and 完成建立 48px height and 16px text while the card is narrower than 48rem', () => {
      const { rerender } = render(
        <StepFormShell
          steps={steps}
          currentIndex={1}
          onPrev={vi.fn()}
          onNext={vi.fn()}
          actionSize="large"
        >
          <p>content</p>
        </StepFormShell>
      );
      for (const name of ['上一步', '下一步']) {
        expect(screen.getByRole('button', { name })).toHaveClass(
          '@max-3xl:h-12',
          '@max-3xl:text-base',
          // Width still comes from the 20px padding, 76px minimum.
          'min-w-[76px]',
          'px-5'
        );
      }
      rerender(
        <StepFormShell
          steps={steps}
          currentIndex={2}
          onPrev={vi.fn()}
          onNext={vi.fn()}
          actionSize="large"
        >
          <p>content</p>
        </StepFormShell>
      );
      expect(screen.getByRole('button', { name: '完成建立' })).toHaveClass(
        '@max-3xl:h-12',
        '@max-3xl:text-base'
      );
    });

    it('keeps 完成建立 narrow on the last step', () => {
      renderRow(2);
      expect(screen.getByRole('button', { name: '完成建立' })).toHaveClass(
        'min-w-[76px]',
        'px-5'
      );
    });
  });

  describe('fixed-height, centred card matches the Bonny prototype (#1020)', () => {
    const renderShell = (index = 0) =>
      render(
        <StepFormShell
          steps={steps}
          currentIndex={index}
          onPrev={vi.fn()}
          onNext={vi.fn()}
        >
          <p>content</p>
        </StepFormShell>
      );

    it('gives the card one fixed height for every step: 38rem (608px) at most, 92px from the screen edges, 18rem at least', () => {
      renderShell();
      const card = screen.getByTestId('step-form-card');
      expect(card).toHaveClass('h-[var(--step-card-height)]');
      expect(card).not.toHaveClass('min-h-0');
      expect(card.className).toContain(
        '[--step-card-height:clamp(18rem,calc(100dvh_-_2_*_var(--step-edge)),38rem)]'
      );
      // 5.75rem (92px) in the prototype, never under the fixed header + banner.
      expect(card.className).toContain(
        '[--step-edge:max(5.75rem,calc(var(--header-height)_+_var(--banner-height,0px)_+_1rem))]'
      );
    });

    it('shrinks the rails and the edge distance on very short screens (<= 32rem tall)', () => {
      renderShell();
      const card = screen.getByTestId('step-form-card');
      expect(card.className).toContain(
        '[@media(max-height:32rem)]:[--step-card-height:max(12rem,calc(100dvh_-_2_*_var(--step-edge)))]'
      );
    });

    it('centres the card in one screen minus the header and a header-high strip, where the site footer starts (#1067)', () => {
      renderShell();
      const section = screen.getByTestId('step-form-card').parentElement!;
      expect(section).toHaveClass(
        'flex',
        'items-center',
        'justify-center',
        'min-h-[calc(100dvh_-_var(--header-height)_-_var(--banner-height,0px)_-_var(--onboarding-bottom-space))]'
      );
    });

    it('lays the card out as progress bar / scrolling content / button row, with the rails the same height', () => {
      renderShell();
      const frame = screen.getByTestId('step-form-frame');
      expect(frame).toHaveClass(
        'grid',
        'h-full',
        'grid-rows-[var(--step-rail)_minmax(0,1fr)_var(--step-rail)]',
        '[--step-rail:72px]',
        '@3xl:[--step-rail:84px]',
        '[@media(max-height:32rem)]:[--step-rail:48px]',
        '[@media(max-height:32rem)]:@3xl:[--step-rail:48px]'
      );
      expect(frame).toContainElement(screen.getByTestId('step-progress-rail'));
      expect(frame).toContainElement(screen.getByTestId('step-form-scroll'));
      expect(frame).toContainElement(screen.getByTestId('step-form-actions'));
    });

    it('scrolls only the content: progress bar and buttons are outside the scrolling area', () => {
      renderShell();
      const scroll = screen.getByTestId('step-form-scroll');
      expect(scroll).toHaveClass(
        'h-full',
        'overflow-y-auto',
        'overscroll-contain'
      );
      // Its wrapper takes the grid row (and may shrink to it).
      expect(screen.getByTestId('step-form-scroll-area')).toHaveClass(
        'min-h-0'
      );
      // Containing block for absolutely positioned bits inside (Radix's hidden
      // checkbox inputs): without it they escape the scroll area and make the
      // whole page scroll.
      expect(scroll).toHaveClass('relative');
      expect(scroll).toContainElement(screen.getByTestId('step-form-page'));
      expect(scroll).toContainElement(
        screen.getByRole('heading', { level: 2, name: '身分資料' })
      );
      expect(scroll).not.toContainElement(
        screen.getByTestId('step-progress-rail')
      );
      expect(scroll).not.toContainElement(
        screen.getByTestId('step-form-actions')
      );
      expect(scroll).not.toContainElement(
        screen.getByRole('button', { name: '下一步' })
      );
    });

    it('bleeds the scroll area to the card edge and gives the content the same inset back, so focus rings at the column edge are not clipped', () => {
      renderShell();
      const scroll = screen.getByTestId('step-form-scroll');
      expect(screen.getByTestId('step-form-scroll-area')).toHaveClass(
        'mx-[calc(var(--step-inset)_*_-1)]'
      );
      expect(scroll).toHaveClass('scroll-py-3');
      const inner = scroll.firstElementChild as HTMLElement;
      expect(inner).toHaveClass('px-[var(--step-inset)]', 'min-h-full');
      // The page itself keeps 16px above and below, so a ring on the first or
      // last field is never cut by the scroll edge.
      expect(screen.getByTestId('step-form-page')).toHaveClass('py-4');
    });

    it('hides the native scrollbar at every width with no gutter, so the 42rem column stays centred and fields do not move (prototype)', () => {
      renderShell();
      const scroll = screen.getByTestId('step-form-scroll');
      expect(scroll).toHaveClass(
        '[scrollbar-width:none]',
        '[&::-webkit-scrollbar]:hidden'
      );
      // The old card-width-dependent thin scrollbar and gutter are gone.
      expect(scroll.className).not.toContain('scrollbar-gutter');
      expect(scroll.className).not.toContain('scrollbar-width:thin');
      expect(scroll.className).not.toContain('@max-3xl:[&::-webkit-scrollbar]');
      expect(scroll.firstElementChild).toHaveClass('px-[var(--step-inset)]');
      expect(screen.getByTestId('step-form-page')).toHaveClass(
        'mx-auto',
        'max-w-2xl'
      );
    });

    describe('custom scroll rail', () => {
      let sizes: { scrollHeight: number; clientHeight: number };
      const spies: Array<ReturnType<typeof vi.spyOn>> = [];
      const frames: FrameRequestCallback[] = [];

      beforeEach(() => {
        sizes = { scrollHeight: 300, clientHeight: 300 };
        spies.push(
          vi
            .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
            .mockImplementation(() => sizes.scrollHeight),
          vi
            .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
            // jsdom has no layout: the scroll area and the rail are the same height.
            .mockImplementation(() => sizes.clientHeight)
        );
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
          frames.push(cb);
          return frames.length;
        });
        vi.stubGlobal('cancelAnimationFrame', vi.fn());
      });
      afterEach(() => {
        for (const spy of spies.splice(0)) spy.mockRestore();
        frames.length = 0;
        vi.unstubAllGlobals();
      });
      const flushFrames = () => {
        act(() => {
          for (const cb of frames.splice(0)) cb(0);
        });
      };

      it('draws no rail while the content fits', () => {
        renderShell();
        expect(screen.queryByTestId('step-form-scroll-rail')).toBeNull();
      });

      it('draws a hidden-from-AT rail on the scroll area once the content overflows, and drops it again when it fits', () => {
        sizes = { scrollHeight: 600, clientHeight: 300 };
        renderShell();
        const rail = screen.getByTestId('step-form-scroll-rail');
        expect(rail).toHaveAttribute('aria-hidden', 'true');
        expect(screen.getByTestId('step-form-scroll-area')).toContainElement(
          rail
        );
        // A sibling of the scrolling element, not inside what scrolls.
        expect(screen.getByTestId('step-form-scroll')).not.toContainElement(
          rail
        );
        // 24px wide on the area's right edge, 8px of air above and below.
        expect(rail).toHaveClass(
          'absolute',
          'inset-y-0',
          'right-0',
          'w-6',
          'py-2'
        );
        // 5px rounded track (#F5F5F5) and thumb (#76808F), 8px in, no arrows.
        expect(screen.getByTestId('step-form-scroll-track')).toHaveClass(
          'w-[5px]',
          'right-2',
          'rounded-full',
          'bg-background-bottom'
        );
        const thumb = screen.getByTestId('step-form-scroll-thumb');
        const bar = thumb.firstElementChild as HTMLElement;
        expect(bar).toHaveClass(
          'w-[5px]',
          'right-2',
          'rounded-full',
          'bg-text-tertiary',
          'group-active:bg-brand-700'
        );
        // No transitions to tone down for prefers-reduced-motion.
        expect(rail.innerHTML).not.toContain('transition');

        sizes = { scrollHeight: 300, clientHeight: 300 };
        fireEvent.scroll(screen.getByTestId('step-form-scroll'));
        flushFrames();
        expect(screen.queryByTestId('step-form-scroll-rail')).toBeNull();
      });

      it('sizes and moves the thumb with the scroll position', () => {
        sizes = { scrollHeight: 600, clientHeight: 300 };
        renderShell();
        const rail = screen.getByTestId('step-form-scroll-rail');
        // jsdom has no layout: the rail reports the same height as the area,
        // so the track is 300 - 16 = 284px.
        expect(rail.style.getPropertyValue('--step-rail-thumb-size')).toBe(
          '142px'
        );
        expect(rail.style.getPropertyValue('--step-rail-thumb-offset')).toBe(
          '0px'
        );
        const scroll = screen.getByTestId('step-form-scroll');
        scroll.scrollTop = 300;
        fireEvent.scroll(scroll);
        flushFrames();
        expect(rail.style.getPropertyValue('--step-rail-thumb-offset')).toBe(
          '142px'
        );
        scroll.scrollTop = 150;
        fireEvent.scroll(scroll);
        flushFrames();
        expect(rail.style.getPropertyValue('--step-rail-thumb-offset')).toBe(
          '71px'
        );
      });

      it('throttles scroll updates to one per animation frame', () => {
        sizes = { scrollHeight: 600, clientHeight: 300 };
        renderShell();
        frames.length = 0;
        const scroll = screen.getByTestId('step-form-scroll');
        fireEvent.scroll(scroll);
        fireEvent.scroll(scroll);
        fireEvent.scroll(scroll);
        expect(frames).toHaveLength(1);
      });

      it('scrolls the content when the thumb is dragged or the track is clicked', () => {
        sizes = { scrollHeight: 600, clientHeight: 300 };
        renderShell();
        const scroll = screen.getByTestId('step-form-scroll');
        const thumb = screen.getByTestId('step-form-scroll-thumb');
        firePointer(thumb, 'pointerdown', { clientY: 100 });
        // Room to move: track 284 - thumb 142 = 142px for 300px of scroll.
        firePointer(thumb, 'pointermove', { clientY: 171 });
        expect(scroll.scrollTop).toBe(150);
        firePointer(thumb, 'pointerup', { clientY: 171 });
        firePointer(thumb, 'pointermove', { clientY: 0 });
        expect(scroll.scrollTop).toBe(150);

        // Track click: the thumb's middle goes under the pointer (rail top 0,
        // 8px padding, thumb 142px): y = 8 + 71 puts the thumb at the top.
        firePointer(
          screen.getByTestId('step-form-scroll-rail'),
          'pointerdown',
          {
            clientY: 8 + 71,
          }
        );
        expect(scroll.scrollTop).toBe(0);
      });
    });

    it('centres short pages vertically inside the scroll area', () => {
      renderShell();
      const scroll = screen.getByTestId('step-form-scroll');
      expect(scroll.firstElementChild).toHaveClass('flex', 'flex-col');
      expect(screen.getByTestId('step-form-page')).toHaveClass('my-auto');
    });

    it('marks the scroll area so the step controller can reveal an invalid field inside it', () => {
      renderShell();
      expect(screen.getByTestId('step-form-scroll')).toHaveAttribute(
        'data-step-form-scroll'
      );
    });

    it('starts every step at the top of the scroll area', () => {
      const { rerender } = renderShell(0);
      const scroll = screen.getByTestId('step-form-scroll');
      scroll.scrollTop = 300;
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
      expect(screen.getByTestId('step-form-scroll').scrollTop).toBe(0);
    });
  });
  it('has no eyebrow line above the title (#1005)', () => {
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

  it('left-aligns the default step title like StepHeading: 22px on a narrow card, 28px on a wide one, weight 500 (#1060)', () => {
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
    expect(title).toHaveClass('text-22', '@3xl:text-28', 'font-medium');
    expect(title).not.toHaveClass('text-center');
    expect(title).toHaveAttribute('tabindex', '-1');
    expect(title).toHaveAttribute('data-step-heading');
  });

  it('draws 上一步 in text-secondary (#474D57) at weight 400, like the Design Hub (#1060)', () => {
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
    const prev = screen.getByRole('button', { name: '上一步' });
    expect(prev).toHaveClass('text-text-secondary', 'font-normal');
    expect(prev).not.toHaveClass('text-text-primary', 'font-medium');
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
  describe('step button analytics (X-Tracker #1032)', () => {
    beforeEach(() => {
      vi.mocked(trackButtonClick).mockClear();
    });

    function renderShell(
      props: Partial<ComponentProps<typeof StepFormShell>> = {}
    ) {
      const onPrev = vi.fn();
      const onNext = vi.fn();
      render(
        <StepFormShell
          steps={steps}
          currentIndex={1}
          onPrev={onPrev}
          onNext={onNext}
          analytics={{ formId: 'mentee_onboarding', feature: 'onboarding' }}
          {...props}
        >
          <p>content</p>
        </StepFormShell>
      );
      return { onPrev, onNext };
    }

    it('sends onboarding_step_next_click with the 1-based step and form_id', () => {
      const { onNext } = renderShell();
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));

      expect(onNext).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).toHaveBeenCalledWith({
        buttonId: 'onboarding_step_next_click',
        feature: 'onboarding',
        location: 'onboarding',
        metadata: { step: 2, form_id: 'mentee_onboarding' },
      });
    });

    it('sends onboarding_step_next_click from 完成建立 on the last step', () => {
      renderShell({
        currentIndex: 2,
        analytics: { formId: 'mentor_onboarding', feature: 'onboarding' },
      });
      fireEvent.click(screen.getByRole('button', { name: '完成建立' }));

      expect(trackButtonClick).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).toHaveBeenCalledWith({
        buttonId: 'onboarding_step_next_click',
        feature: 'onboarding',
        location: 'onboarding',
        metadata: { step: 3, form_id: 'mentor_onboarding' },
      });
    });

    it('sends onboarding_step_prev_click with the step the user leaves', () => {
      const { onPrev } = renderShell();
      fireEvent.click(screen.getByRole('button', { name: '上一步' }));

      expect(onPrev).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).toHaveBeenCalledWith({
        buttonId: 'onboarding_step_prev_click',
        feature: 'onboarding',
        location: 'onboarding',
        metadata: { step: 2, form_id: 'mentee_onboarding' },
      });
    });

    it('sends nothing while saving (both buttons are disabled)', () => {
      renderShell({ isSubmitting: true });
      fireEvent.click(screen.getByRole('button', { name: /儲存中/ }));
      fireEvent.click(screen.getByRole('button', { name: '上一步' }));

      expect(trackButtonClick).not.toHaveBeenCalled();
    });

    it('sends nothing when 上一步 is disabled by the caller', () => {
      const { onPrev } = renderShell({ prevDisabled: true });
      fireEvent.click(screen.getByRole('button', { name: '上一步' }));

      expect(onPrev).not.toHaveBeenCalled();
      expect(trackButtonClick).not.toHaveBeenCalled();
    });

    it.each([
      ['下一步', 'onNext'],
      ['上一步', 'onPrev'],
    ] as const)(
      'still runs the %s handler when analytics throws',
      (name, handler) => {
        vi.mocked(trackButtonClick).mockImplementationOnce(() => {
          throw new Error('gtag failed');
        });
        const handlers = renderShell();
        fireEvent.click(screen.getByRole('button', { name }));

        expect(trackButtonClick).toHaveBeenCalledTimes(1);
        expect(handlers[handler]).toHaveBeenCalledTimes(1);
      }
    );

    it('keeps the step buttons out of the declarative listener, so a click is sent once', () => {
      renderShell();
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '下一步' })
        )
      ).toBeNull();
      expect(
        getAnalyticsClickPayloadFromElement(
          screen.getByRole('button', { name: '上一步' })
        )
      ).toBeNull();
    });

    it('sends nothing without an analytics prop (the shell hard-codes no form)', () => {
      const { onNext } = renderShell({ analytics: undefined });
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));
      fireEvent.click(screen.getByRole('button', { name: '上一步' }));

      expect(onNext).toHaveBeenCalledTimes(1);
      expect(trackButtonClick).not.toHaveBeenCalled();
    });
  });
});
