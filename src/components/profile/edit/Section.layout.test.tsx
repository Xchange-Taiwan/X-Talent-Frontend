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

  it('merges headerClassName onto the inline title row over the shared mb-2 (#1007)', () => {
    const { container, rerender } = render(
      <Section id="location" variant="inline" title="地區">
        <input />
      </Section>
    );
    const header = () => container.querySelector('#location > div');
    expect(header()).toHaveClass('mb-2');

    rerender(
      <Section
        id="location"
        variant="inline"
        title="地區"
        headerClassName="mb-3 sm:mb-4"
      >
        <input />
      </Section>
    );
    expect(header()).toHaveClass('mb-3', 'sm:mb-4');
    expect(header()).not.toHaveClass('mb-2');
  });

  it('uses the Design Hub editor label column for option-a outside a multi-step page (#1007)', () => {
    const { container } = render(
      <Section id="about" variant="option-a" title="關於我">
        <p>body</p>
      </Section>
    );
    const row = container.querySelector('#about');
    // 164px label column, 28px gap to the field.
    expect(row).toHaveClass('lg:gap-7');
    expect(row).not.toHaveClass('lg:gap-8');
    const labelColumn = row?.firstElementChild;
    expect(labelColumn).toHaveClass('lg:w-[164px]');
    expect(labelColumn).not.toHaveClass('lg:w-48');
    // Label 14px / 600.
    expect(screen.getByText('關於我')).toHaveClass('text-sm', 'font-semibold');
    expect(screen.getByText('關於我')).not.toHaveClass('font-bold');
  });

  it('lets the profile editor override the inline title weight; default stays bold (#1007)', () => {
    const { rerender } = render(
      <Section id="location" variant="inline" title="地區">
        <input />
      </Section>
    );
    expect(screen.getByText('地區')).toHaveClass('font-bold');

    rerender(
      <Section
        id="location"
        variant="inline"
        title="地區"
        titleClassName="font-semibold"
      >
        <input />
      </Section>
    );
    expect(screen.getByText('地區')).toHaveClass('font-semibold');
    expect(screen.getByText('地區')).not.toHaveClass('font-bold');
  });

  it('marks only required fields in the profile editor: no 選填 badge, red * on required (#1009 Q12)', () => {
    render(
      <>
        <Section id="educations" variant="option-a" title="教育經歷" optional>
          <p>body</p>
        </Section>
        <Section id="about" variant="option-a" title="關於我" required>
          <p>body</p>
        </Section>
      </>
    );
    expect(screen.queryByText('選填')).not.toBeInTheDocument();
    expect(screen.getByText('教育經歷').textContent).toBe('教育經歷');
    const requiredTitle = screen.getByText('關於我');
    const star = requiredTitle.querySelector('[aria-hidden="true"]');
    expect(star).toHaveTextContent('*');
    expect(star).toHaveClass('text-status-error-default');
  });

  it('puts the red * where the layout says unless requiredPosition is given: before the title in the editor, after it in a multi-step page (#1007)', () => {
    const markAt = (title: string) => {
      const el = screen.getByText(title);
      const star = el.querySelector('[aria-hidden="true"]');
      return star === el.firstChild
        ? 'prefix'
        : star === el.lastChild
          ? 'suffix'
          : null;
    };

    const { unmount } = render(
      <>
        <Section id="about" variant="option-a" title="關於我" required>
          <p>body</p>
        </Section>
        <Section
          id="name"
          variant="inline"
          title="姓名"
          required
          requiredPosition="suffix"
        >
          <input />
        </Section>
      </>
    );
    expect(markAt('關於我')).toBe('prefix');
    expect(markAt('姓名')).toBe('suffix');
    unmount();

    render(
      stacked(
        <>
          <Section id="location" variant="inline" title="地區" required>
            <input />
          </Section>
          <Section
            id="have_topic"
            variant="option-a"
            title="我能提供的服務"
            required
          >
            <p>body</p>
          </Section>
          <Section
            id="legacy"
            variant="inline"
            title="舊欄位"
            required
            requiredPosition="prefix"
          >
            <input />
          </Section>
        </>
      )
    );
    expect(markAt('地區')).toBe('suffix');
    expect(markAt('我能提供的服務')).toBe('suffix');
    expect(markAt('舊欄位')).toBe('prefix');
  });

  it('keeps the 選填 badge in a multi-step page (wizards follow their own prototypes)', () => {
    render(
      stacked(
        <Section variant="option-a" title="個人連結" optional>
          <p>body</p>
        </Section>
      )
    );
    expect(screen.getByText('選填')).toBeInTheDocument();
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
