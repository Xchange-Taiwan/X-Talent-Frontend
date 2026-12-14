import { fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { Category } from './category-multi-select';
import { CompactCategoryPicker } from './compact-category-picker';

const CATEGORIES: Category[] = [
  {
    key: 'design',
    label: '設計',
    options: [
      { value: 'uiux', label: '產品設計／UIUX' },
      { value: 'frontend', label: '前端工程' },
      { value: 'pm', label: '產品經理' },
    ],
  },
];

function renderPicker(variant?: 'default' | 'editor') {
  return render(
    <CompactCategoryPicker
      categories={CATEGORIES}
      value={['uiux', 'frontend']}
      onChange={vi.fn()}
      addLabel="新增職位"
      countText="已選 2 / 10"
      variant={variant}
    />
  );
}

describe('CompactCategoryPicker', () => {
  it('keeps the original chip, add button and inline count by default', () => {
    const { container } = renderPicker();
    // Pinned to develop: the multi-step wizards keep this exact spacing
    // (chips → 新增 12px = space-y-2.5 + the list's 2px ring padding).
    expect(container.firstElementChild).toHaveClass('space-y-2.5');
    expect(container.firstElementChild).not.toHaveClass('flex-col');
    expect(container.firstElementChild).not.toHaveClass('gap-2.5');
    const list = screen.getByRole('list', { name: '已選項目' });
    expect(list.className).toBe('flex flex-wrap items-center gap-2 p-0.5');

    const chip = screen.getByText('產品設計／UIUX').closest('li');
    expect(chip).toHaveClass('min-h-[38px]', 'font-medium');
    const add = screen.getByRole('button', { name: '新增職位' });
    expect(add).toHaveClass('min-h-[42px]');
    // Count shares the add-button row.
    expect(screen.getByText('已選 2 / 10').parentElement).toBe(
      add.parentElement
    );
  });

  it('uses the prototype metrics in the onboarding variant and shows no count unless given (#1021)', () => {
    const { container } = render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={['uiux', 'frontend']}
        onChange={vi.fn()}
        addLabel="新增技能"
        countText=""
        variant="onboarding"
      />
    );
    // 36px / 13px chips 10px apart, a 44px 16px-radius add button 18px below.
    const chip = screen.getByText('產品設計／UIUX').closest('li');
    expect(chip).toHaveClass(
      'min-h-9',
      'rounded-full',
      'text-13',
      'font-normal'
    );
    expect(screen.getByRole('list', { name: '已選項目' })).toHaveClass(
      'gap-2.5',
      '-m-0.5'
    );
    expect(screen.getByRole('button', { name: '新增技能' })).toHaveClass(
      'h-11',
      'rounded-2xl'
    );
    expect(container.firstElementChild).toHaveClass('flex-col', 'gap-[18px]');
    expect(screen.queryByText(/已選/)).not.toBeInTheDocument();
  });

  it('opens the anchored popover by default and the centered dialog only on request (#1021)', async () => {
    const { unmount } = render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        addLabel="新增技能"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    expect(screen.queryByTestId('category-picker-dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: '完成' })).toBeNull();
    unmount();

    render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        addLabel="新增技能"
        presentation="dialog"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    expect(await screen.findByTestId('category-picker-dialog')).toBeVisible();
    expect(screen.getByRole('heading', { name: /選擇技能/ })).toBeVisible();
  });

  it('uses the profile editor metrics in the editor variant (#1007)', () => {
    const { container } = renderPicker('editor');

    const chip = screen.getByText('產品設計／UIUX').closest('li');
    // 40px chip, padding 6px 8px 6px 16px, 400 weight, 24px radius.
    expect(chip).toHaveClass(
      'min-h-10',
      'py-1.5',
      'pr-2',
      'pl-4',
      'font-normal',
      'rounded-3xl'
    );
    expect(chip).not.toHaveClass('font-medium');

    // Add button 48px on mobile / 44px from md (Design Hub, #1010), 16px
    // below the chips.
    const add = screen.getByRole('button', { name: '新增職位' });
    expect(add).toHaveClass('h-12', 'md:h-11', 'px-3');
    expect(add).not.toHaveClass('min-h-11');
    expect(add).not.toHaveClass('h-11');
    expect(container.firstElementChild).toHaveClass('flex-col', 'gap-4');
    // Ring gutter cancelled so chips line up with the 新增 button.
    expect(screen.getByRole('list', { name: '已選項目' })).toHaveClass(
      'p-0.5',
      '-m-0.5'
    );

    // Count on its own row under the add button, right aligned, #474D57.
    const count = screen.getByText('已選 2 / 10');
    expect(count.parentElement).toHaveClass('flex-col');
    expect(count.parentElement).not.toHaveClass('justify-between');
    expect(add.compareDocumentPosition(count)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(count).toHaveClass('mt-2', 'text-right', 'text-text-secondary');
  });
});

// QA (#1007): deleting a chip with × removed the focused button and dropped
// keyboard focus to <body>. Focus moves to the next chip's ×, else the
// previous one, else the 新增 button. Both variants (focus only, no styling).
describe.each(['default', 'editor'] as const)(
  'CompactCategoryPicker chip delete focus (%s)',
  (variant) => {
    function Controlled({ initial }: { initial: string[] }) {
      const [value, setValue] = useState(initial);
      return (
        <CompactCategoryPicker
          categories={CATEGORIES}
          value={value}
          onChange={setValue}
          addLabel="新增職位"
          variant={variant}
        />
      );
    }

    const remove = (label: string) => {
      const button = screen.getByRole('button', { name: `刪除${label}` });
      button.focus();
      fireEvent.click(button);
    };

    it('moves focus to the next chip after deleting one in the middle', () => {
      render(<Controlled initial={['uiux', 'frontend', 'pm']} />);
      remove('前端工程');
      expect(
        screen.queryByRole('button', { name: '刪除前端工程' })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '刪除產品經理' })
      ).toHaveFocus();
    });

    it('moves focus to the previous chip after deleting the last one', () => {
      render(<Controlled initial={['uiux', 'frontend', 'pm']} />);
      remove('產品經理');
      expect(
        screen.getByRole('button', { name: '刪除前端工程' })
      ).toHaveFocus();
    });

    it('moves focus to the add button after deleting the only chip', () => {
      render(<Controlled initial={['uiux']} />);
      remove('產品設計／UIUX');
      expect(screen.queryByRole('list', { name: '已選項目' })).toBeNull();
      expect(screen.getByRole('button', { name: '新增職位' })).toHaveFocus();
    });

    it('leaves focus alone when the parent keeps the value', () => {
      render(
        <CompactCategoryPicker
          categories={CATEGORIES}
          value={['uiux', 'frontend']}
          onChange={vi.fn()}
          addLabel="新增職位"
          variant={variant}
        />
      );
      remove('產品設計／UIUX');
      expect(
        screen.getByRole('button', { name: '刪除產品設計／UIUX' })
      ).toHaveFocus();
    });
  }
);
