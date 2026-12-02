import { render, screen } from '@testing-library/react';
import React from 'react';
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
    expect(container.firstElementChild).not.toHaveClass('flex-col', 'gap-2.5');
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

    // 44px add button, 16px below the chips.
    const add = screen.getByRole('button', { name: '新增職位' });
    expect(add).toHaveClass('min-h-11', 'px-3');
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
