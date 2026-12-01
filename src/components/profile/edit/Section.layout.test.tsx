import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';

import { Section, SectionAddButton, SectionEmptyHint } from './Section';

const stacked = (children: React.ReactNode) => (
  <SectionLayoutProvider value={{ stacked: true, hiddenTitles: ['工作經驗'] }}>
    {children}
  </SectionLayoutProvider>
);

describe('Section layout context (#992)', () => {
  it('keeps the default add button and empty hint outside a multi-step page', () => {
    const onClick = vi.fn();
    render(
      <>
        <SectionEmptyHint show>請新增至少一項工作經歷</SectionEmptyHint>
        <SectionAddButton onClick={onClick}>新增工作經驗</SectionAddButton>
      </>
    );
    expect(screen.getByText('請新增至少一項工作經歷')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: '新增工作經驗' });
    expect(button).toHaveClass('rounded-full');
    expect(button).not.toHaveClass('border-dashed');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('uses the full-width dashed tile and hides the duplicate hint when stacked', () => {
    render(
      stacked(
        <>
          <SectionEmptyHint show>請新增至少一項工作經歷</SectionEmptyHint>
          <SectionAddButton onClick={vi.fn()}>新增工作經驗</SectionAddButton>
        </>
      )
    );
    expect(
      screen.queryByText('請新增至少一項工作經歷')
    ).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: '新增工作經驗' });
    expect(button).toHaveClass('w-full', 'border-dashed', 'rounded-2xl');
  });

  it('applies #984 v25 label spacing to inline sections only when stacked', () => {
    const { container, rerender } = render(
      <Section id="name" variant="inline" title="姓名">
        <input />
      </Section>
    );
    const header = () => container.querySelector('#name > div');
    expect(header()).toHaveClass('mb-2');

    rerender(
      stacked(
        <Section id="name" variant="inline" title="姓名">
          <input />
        </Section>
      )
    );
    expect(header()).toHaveClass('mb-3', 'sm:mb-4');
    expect(header()).not.toHaveClass('mb-2');
  });

  it('hides a stacked option-a title that repeats the step heading', () => {
    render(
      stacked(
        <Section variant="option-a" title="工作經驗" subtitle="建議至少 1 筆。">
          <p>body</p>
        </Section>
      )
    );
    expect(screen.queryByText('工作經驗')).not.toBeInTheDocument();
    expect(screen.getByText('建議至少 1 筆。')).toBeInTheDocument();
  });
});
