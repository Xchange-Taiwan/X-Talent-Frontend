import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { STEP_FORM_SCROLL_ATTRIBUTE } from '@/lib/ui/scrollBelowHeader';
import type { Category } from '@/types/category';

import { InlineCategoryChecklist } from './inline-category-checklist';

const CATEGORIES: Category[] = [
  {
    key: 'software',
    label: '軟體開發',
    options: [
      { value: 'fe', label: '前端工程師' },
      { value: 'be', label: '後端工程師' },
      { value: 'data', label: '資料工程師' },
    ],
  },
  {
    key: 'design',
    label: '產品設計',
    options: [
      { value: 'uiux', label: 'UI/UX 設計師' },
      { value: 'pm', label: '產品經理' },
    ],
  },
];

function Controlled({
  initial = [],
  maxSelected = 10,
  onChange,
  categories = CATEGORIES,
}: {
  initial?: string[];
  maxSelected?: number;
  onChange?: (next: string[]) => void;
  categories?: Category[];
}) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <InlineCategoryChecklist
      categories={categories}
      value={value}
      maxSelected={maxSelected}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe('InlineCategoryChecklist (#1014)', () => {
  it('lists every option on the page, grouped under its category, without a button to open', () => {
    render(<Controlled />);
    const software = screen.getByRole('group', { name: '軟體開發' });
    const design = screen.getByRole('group', { name: '產品設計' });
    expect(within(software).getAllByRole('checkbox')).toHaveLength(3);
    expect(within(design).getAllByRole('checkbox')).toHaveLength(2);
    expect(
      within(design).getByRole('checkbox', { name: '產品經理' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('adds options in click order and removes them when unchecked', () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: '產品經理' }));
    fireEvent.click(screen.getByRole('checkbox', { name: '前端工程師' }));
    expect(onChange).toHaveBeenLastCalledWith(['pm', 'fe']);
    expect(screen.getByRole('checkbox', { name: '產品經理' })).toBeChecked();

    fireEvent.click(screen.getByRole('checkbox', { name: '產品經理' }));
    expect(onChange).toHaveBeenLastCalledWith(['fe']);
    expect(
      screen.getByRole('checkbox', { name: '產品經理' })
    ).not.toBeChecked();
  });

  it('toggles from a click on the row label, not just the box', () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    fireEvent.click(screen.getByText('後端工程師'));
    expect(onChange).toHaveBeenLastCalledWith(['be']);
  });

  it('locks unchecked options at the limit and unlocks them after one is removed', () => {
    render(<Controlled initial={['fe', 'be']} maxSelected={2} />);
    expect(screen.getByRole('checkbox', { name: '資料工程師' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: '產品經理' })).toBeDisabled();
    // Already-checked options stay enabled so they can be removed.
    const fe = screen.getByRole('checkbox', { name: '前端工程師' });
    expect(fe).toBeEnabled();

    fireEvent.click(fe);
    expect(screen.getByRole('checkbox', { name: '資料工程師' })).toBeEnabled();
  });

  it('never reports more than maxSelected values', () => {
    const onChange = vi.fn();
    render(
      <InlineCategoryChecklist
        categories={CATEGORIES}
        value={['fe', 'be']}
        maxSelected={2}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByText('產品經理'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps already-selected values that are not in the catalog when toggling others', () => {
    const onChange = vi.fn();
    render(<Controlled initial={['legacy']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: '前端工程師' }));
    expect(onChange).toHaveBeenLastCalledWith(['legacy', 'fe']);
  });

  it('puts the groups in one scrollable list so the page buttons stay below it', () => {
    render(<Controlled />);
    const list = screen.getByTestId('inline-category-checklist');
    expect(list.className).toContain('overflow-y-auto');
    expect(list).toContainElement(
      screen.getByRole('group', { name: '軟體開發' })
    );
  });

  it('shows an empty message and no checkboxes when there are no options', () => {
    render(<Controlled categories={[]} />);
    expect(screen.getByText('目前沒有可選擇的項目')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('skips categories that have no options', () => {
    render(
      <Controlled
        categories={[
          ...CATEGORIES,
          { key: 'empty', label: '空分組', options: [] },
        ]}
      />
    );
    expect(
      screen.queryByRole('group', { name: '空分組' })
    ).not.toBeInTheDocument();
  });

  it('moves through the checkboxes with Tab and toggles with Space', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await user.tab();
    expect(screen.getByRole('checkbox', { name: '前端工程師' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: '後端工程師' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith(['be']);
  });

  it('scrolls only the list to show a focused row that sits above or below its visible part', () => {
    render(<Controlled />);
    const list = screen.getByTestId('inline-category-checklist');
    const firstRow = screen
      .getByRole('checkbox', { name: '前端工程師' })
      .closest('li')!;
    const lastRow = screen
      .getByRole('checkbox', { name: '產品經理' })
      .closest('li')!;
    const rect = (top: number, bottom: number) =>
      ({ top, bottom, height: bottom - top }) as DOMRect;
    list.getBoundingClientRect = () => rect(100, 400);

    // Row scrolled out above the list (e.g. focused by the step controller
    // with preventScroll after an empty 下一步).
    list.scrollTop = 200;
    firstRow.getBoundingClientRect = () => rect(-60, -16);
    fireEvent.focusIn(screen.getByRole('checkbox', { name: '前端工程師' }));
    expect(list.scrollTop).toBe(40);

    // Row below the list.
    list.scrollTop = 0;
    lastRow.getBoundingClientRect = () => rect(420, 464);
    fireEvent.focusIn(screen.getByRole('checkbox', { name: '產品經理' }));
    expect(list.scrollTop).toBe(64);

    // A visible row does not move the list.
    list.scrollTop = 10;
    firstRow.getBoundingClientRect = () => rect(150, 194);
    fireEvent.focusIn(screen.getByRole('checkbox', { name: '前端工程師' }));
    expect(list.scrollTop).toBe(10);
  });

  it('scrolls the nearest overflowing scrolling ancestor instead when the list is not a scroller itself (onboarding card, #1020)', () => {
    render(
      <div data-testid="card-scroll" style={{ overflowY: 'auto' }}>
        <Controlled />
      </div>
    );
    const area = screen.getByTestId('card-scroll');
    const list = screen.getByTestId('inline-category-checklist');
    // jsdom has no layout: say the card area overflows (800px of content in
    // 300px), while the list itself does not.
    Object.defineProperty(area, 'scrollHeight', { value: 800 });
    Object.defineProperty(area, 'clientHeight', { value: 300 });
    const lastRow = screen
      .getByRole('checkbox', { name: '產品經理' })
      .closest('li')!;
    const rect = (top: number, bottom: number) =>
      ({ top, bottom, height: bottom - top }) as DOMRect;
    area.getBoundingClientRect = () => rect(100, 400);
    lastRow.getBoundingClientRect = () => rect(420, 464);

    fireEvent.focusIn(screen.getByRole('checkbox', { name: '產品經理' }));

    expect(area.scrollTop).toBe(64);
    expect(list.scrollTop).toBe(0);
  });

  it('prefers the step form scroll area (data-step-form-scroll) over walking computed styles (#1020)', () => {
    // Neither ancestor has overflow styles jsdom could see: only the marker
    // says which one scrolls.
    render(
      <div data-testid="outer-scroll" style={{ overflowY: 'auto' }}>
        <div
          data-testid="card-scroll"
          {...{ [STEP_FORM_SCROLL_ATTRIBUTE]: '' }}
        >
          <Controlled />
        </div>
      </div>
    );
    const area = screen.getByTestId('card-scroll');
    const outer = screen.getByTestId('outer-scroll');
    Object.defineProperty(outer, 'scrollHeight', { value: 900 });
    Object.defineProperty(outer, 'clientHeight', { value: 300 });
    const lastRow = screen
      .getByRole('checkbox', { name: '產品經理' })
      .closest('li')!;
    const rect = (top: number, bottom: number) =>
      ({ top, bottom, height: bottom - top }) as DOMRect;
    area.getBoundingClientRect = () => rect(100, 400);
    lastRow.getBoundingClientRect = () => rect(420, 464);

    fireEvent.focusIn(screen.getByRole('checkbox', { name: '產品經理' }));

    expect(area.scrollTop).toBe(64);
    expect(outer.scrollTop).toBe(0);
  });
  it('uses the #996 measured row and heading styles', () => {
    render(<Controlled initial={['fe']} />);
    const checkedRow = screen
      .getByRole('checkbox', { name: '前端工程師' })
      .closest('label')!;
    const uncheckedRow = screen
      .getByRole('checkbox', { name: '後端工程師' })
      .closest('label')!;
    // 44px rows, 16px radius, 16px text.
    for (const row of [checkedRow, uncheckedRow]) {
      expect(row).toHaveClass('min-h-11', 'rounded-2xl', 'text-base');
    }
    // Checked: brand-50 fill, brand-700 text; unchecked rows have neither.
    expect(checkedRow).toHaveClass('bg-brand-50', 'text-brand-700');
    expect(uncheckedRow).not.toHaveClass('bg-brand-50');
    // Checked box: brand-500 with a white tick.
    const checkedBox = screen.getByRole('checkbox', { name: '前端工程師' });
    expect(checkedBox.className).toContain(
      'data-[state=checked]:border-brand-500'
    );
    expect(checkedBox.className).toContain(
      'data-[state=checked]:text-background-white'
    );
    // Group heading: 14px / 500 / text-secondary over a 1px divider.
    const heading = screen.getByText('軟體開發');
    expect(heading).toHaveClass(
      'text-sm',
      'font-medium',
      'text-text-secondary',
      'border-b',
      'border-background-border'
    );
  });

  it('draws one inset focus ring on the whole row and none on the checkbox itself', () => {
    render(<Controlled />);
    const box = screen.getByRole('checkbox', { name: '前端工程師' });
    const row = box.closest('label')!;
    expect(row.className).toContain('has-[:focus-visible]:ring-2');
    expect(row.className).toContain('has-[:focus-visible]:ring-inset');
    expect(row.className).toContain('has-[:focus-visible]:ring-brand-700');
    expect(box.className).toContain('focus-visible:ring-0');
    expect(box.className).toContain('focus-visible:ring-offset-0');
    expect(box.className).not.toMatch(/(^|\s)focus-visible:ring-2(\s|$)/);
    expect(box.className).not.toMatch(
      /(^|\s)focus-visible:ring-offset-2(\s|$)/
    );
  });

  it('dims a locked row only once: the text, while the Checkbox fades itself', () => {
    render(<Controlled initial={['fe']} maxSelected={1} />);
    const lockedBox = screen.getByRole('checkbox', { name: '後端工程師' });
    const lockedRow = lockedBox.closest('label')!;
    expect(lockedRow.className).not.toContain('opacity-50');
    expect(lockedRow.className).toContain('text-text-disable');
  });

  it('marks every checkbox invalid when the field has an error', () => {
    render(
      <InlineCategoryChecklist
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        invalid
        describedBy="err-id"
      />
    );
    for (const box of screen.getAllByRole('checkbox')) {
      expect(box).toHaveAttribute('aria-invalid', 'true');
      expect(box).toHaveAttribute('aria-describedby', 'err-id');
    }
  });
});
