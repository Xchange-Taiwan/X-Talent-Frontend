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

  it('onboarding: 32px chips with the add button right after them on the same line, no count (#1069)', () => {
    const { container } = render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={['uiux', 'frontend']}
        onChange={vi.fn()}
        addLabel="新增技能"
        variant="onboarding"
      />
    );
    const chip = screen.getByText('產品設計／UIUX').closest('li');
    expect(chip).toHaveClass(
      'min-h-9',
      'sm:min-h-8',
      'rounded-full',
      'text-sm',
      'font-normal'
    );
    // Chips and button wrap as one row, 8px apart: the list box is dissolved.
    expect(container.firstElementChild).toHaveClass(
      'flex',
      'flex-wrap',
      'items-center',
      'gap-2'
    );
    expect(screen.getByRole('list', { name: '已選項目' })).toHaveClass(
      'contents'
    );
    const add = screen.getByRole('button', { name: '新增技能' });
    expect(add).toHaveClass('h-11', 'rounded-2xl', 'px-4');
    // Design Hub: 16px on phones, 14px from sm, regular weight.
    expect(add).toHaveClass('text-base', 'sm:text-sm', 'font-normal');
    expect(add).not.toHaveClass('font-medium');
    expect(add.parentElement).toBe(container.firstElementChild);
    expect(screen.queryByText(/已選 \d+/)).not.toBeInTheDocument();
  });

  it('onboarding: a missing value turns the add button red and names the error (#1069)', () => {
    const props = {
      categories: CATEGORIES,
      value: [],
      onChange: vi.fn(),
      addLabel: '新增技能',
      variant: 'onboarding' as const,
    };
    const { rerender } = render(
      <CompactCategoryPicker {...props} invalid describedBy="skill-error" />
    );
    const add = screen.getByRole('button', { name: '新增技能' });
    expect(add).toHaveAttribute('aria-invalid', 'true');
    expect(add).toHaveAttribute('aria-describedby', 'skill-error');
    expect(add).toHaveClass('border-status-error-default');

    rerender(<CompactCategoryPicker {...props} />);
    expect(add).not.toHaveAttribute('aria-invalid');
    expect(add).not.toHaveAttribute('aria-describedby');
    expect(add).not.toHaveClass('border-status-error-default');
  });

  it('opens the shared picker dialog in the onboarding variant only; the others keep the anchored popover (#1069)', async () => {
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
        addLabel="新增服務"
        variant="onboarding"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '新增服務' }));
    expect(await screen.findByTestId('category-picker-dialog')).toBeVisible();
    expect(screen.getByRole('heading', { name: /選擇服務/ })).toBeVisible();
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
// previous one, else the 新增 button. Every variant (focus only, no styling).
describe.each(['default', 'editor', 'onboarding'] as const)(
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

// Counts are decided by the variant, not by callers passing `countText=""`
// (#1021 review).
describe('CompactCategoryPicker onboarding defaults (#1021)', () => {
  it('the onboarding variant renders no count line', () => {
    render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={['uiux']}
        onChange={vi.fn()}
        addLabel="新增職位"
        variant="onboarding"
      />
    );
    expect(screen.queryByText(/已選 \d+ \/ 10/)).toBeNull();
  });

  it('the default variant still shows 已選 N / 10 on its own', () => {
    render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={['uiux']}
        onChange={vi.fn()}
        addLabel="新增職位"
      />
    );
    expect(screen.getByText('已選 1 / 10')).toBeInTheDocument();
  });
});
