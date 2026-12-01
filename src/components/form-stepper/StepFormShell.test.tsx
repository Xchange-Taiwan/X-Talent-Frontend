import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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

  it('renders the optional eyebrow and greeting', () => {
    render(
      <StepFormShell
        steps={steps}
        currentIndex={1}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        eyebrow="建立導師資料"
        greeting="Hi Jack"
      >
        <p>content</p>
      </StepFormShell>
    );
    expect(screen.getByText('建立導師資料')).toBeInTheDocument();
    expect(screen.getByText('Hi Jack')).toBeInTheDocument();
  });
});
