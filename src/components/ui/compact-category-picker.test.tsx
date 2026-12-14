import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

// Mentor step 3 (#1021): Bonny's mentor prototype. An anchored popover with
// expanded groups and a footer from 640px up, a bottom sheet below that. The
// profile editor's pickers never get any of it.
describe('CompactCategoryPicker mentor-onboarding variant (#1021)', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });
  const stubPhone = () => {
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes('max-width'),
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList) as typeof window.matchMedia;
  };

  const MANY: Category[] = [
    {
      key: 'skills',
      label: '技能',
      options: Array.from({ length: 12 }, (_, i) => ({
        value: `skill_${i}`,
        label: `技能${i}`,
      })),
    },
    {
      key: 'extra',
      label: '其他',
      options: [{ value: 'other', label: '其他選項' }],
    },
  ];

  function Controlled({
    initial = [],
    variant = 'mentor-onboarding',
    onChange,
  }: {
    initial?: string[];
    variant?: 'default' | 'editor' | 'mentor-onboarding';
    onChange?: (next: string[]) => void;
  }) {
    const [value, setValue] = useState(initial);
    return (
      <CompactCategoryPicker
        categories={MANY}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        addLabel="新增技能"
        searchPlaceholder="搜尋選項"
        variant={variant}
      />
    );
  }

  it('uses the prototype metrics: 38px chips 8px apart, 44px button 16px below, no count', () => {
    const { container } = render(
      <Controlled initial={['skill_0', 'skill_1']} />
    );
    expect(container.firstElementChild).toHaveClass(
      'flex',
      'flex-col',
      'items-start',
      'gap-4'
    );
    const list = screen.getByRole('list', { name: '已選項目' });
    expect(list).toHaveClass('gap-2', 'p-0.5', '-m-0.5');
    const chip = screen.getByText('技能0').closest('li');
    expect(chip).toHaveClass(
      'min-h-[38px]',
      'rounded-full',
      'py-1',
      'pr-1.5',
      'pl-4',
      'font-medium',
      'text-sm'
    );
    expect(screen.getByText('技能0')).toHaveClass('tracking-[0.05em]');
    const add = screen.getByRole('button', { name: '新增技能' });
    expect(add).toHaveClass('h-11', 'rounded-2xl', 'px-3');
    expect(screen.queryByText(/已選 \d+ \/ 10/)).toBeNull();
  });

  it('opens an anchored, portalled popover with expanded groups and the footer, and no 完成 or ×', async () => {
    const { container } = render(<Controlled initial={['skill_0']} />);
    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    const popover = await screen.findByTestId('onboarding-picker-popover');
    // Portalled out of the wizard card (#1020 clips with overflow).
    expect(container).not.toContainElement(popover);
    expect(
      popover.closest('[data-radix-popper-content-wrapper]')
    ).not.toBeNull();
    expect(popover).toHaveAttribute('role', 'dialog');
    // Focus starts on the panel (no ring on the search box on open).
    expect(popover).toHaveFocus();
    expect(popover).toHaveAccessibleName('搜尋並選擇技能');
    expect(popover).toHaveClass(
      'w-[min(360px,calc(100vw-32px))]',
      'rounded-lg',
      'border',
      'overflow-auto',
      'shadow-onboarding-popover',
      'max-h-[var(--radix-popover-content-available-height)]'
    );
    expect(popover).not.toHaveClass('bg-transparent', 'border-0');
    // Groups are expanded from the start, with their own counters.
    const group = within(popover).getByRole('button', { name: /技能/ });
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(within(group).getByText('1 / 12')).toBeInTheDocument();
    expect(
      within(popover).getByRole('button', { name: /其他/ })
    ).toHaveAttribute('aria-expanded', 'true');
    expect(within(popover).getByText('其他選項')).toBeInTheDocument();
    expect(
      within(popover).getByPlaceholderText('搜尋選項')
    ).toBeInTheDocument();
    expect(
      within(popover).getByText('已選 1 項，最多 10 項')
    ).toBeInTheDocument();
    expect(within(popover).queryByRole('button', { name: '完成' })).toBeNull();
    expect(within(popover).queryByRole('button', { name: '關閉' })).toBeNull();
    expect(screen.queryByTestId('onboarding-picker-sheet')).toBeNull();
    expect(screen.queryByTestId('category-picker-dialog')).toBeNull();
  });

  it('keeps the popover open while ticking, applies each tick at once and keeps the 10-item limit', async () => {
    const onChange = vi.fn();
    render(
      <Controlled
        initial={Array.from({ length: 9 }, (_, i) => `skill_${i}`)}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    const popover = await screen.findByTestId('onboarding-picker-popover');
    expect(
      within(popover).getByText('已選 9 項，最多 10 項')
    ).toBeInTheDocument();

    fireEvent.click(within(popover).getByRole('checkbox', { name: '技能9' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.arrayContaining(['skill_9'])
    );
    expect(popover).toBeInTheDocument();
    // At 10: the footer says how to go on, the other options lock, ticked ones stay free.
    expect(
      within(popover).getByText('已選 10 項，最多 10 項；請先移除其他項目。')
    ).toHaveClass('text-status-error-default');
    expect(
      within(popover).getByRole('checkbox', { name: '技能10' })
    ).toBeDisabled();
    expect(
      within(popover).getByRole('checkbox', { name: '其他選項' })
    ).toBeDisabled();
    expect(
      within(popover).getByRole('checkbox', { name: '技能0' })
    ).toBeEnabled();

    fireEvent.click(within(popover).getByRole('checkbox', { name: '技能0' }));
    expect(
      within(popover).getByText('已選 9 項，最多 10 項')
    ).toBeInTheDocument();
    expect(
      within(popover).getByRole('checkbox', { name: '技能10' })
    ).toBeEnabled();
  });

  it('closes with Esc and returns focus to the add button', async () => {
    render(<Controlled />);
    const add = screen.getByRole('button', { name: '新增技能' });
    fireEvent.click(add);
    const popover = await screen.findByTestId('onboarding-picker-popover');
    fireEvent.keyDown(popover, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByTestId('onboarding-picker-popover')).toBeNull()
    );
    expect(add).toHaveFocus();
  });

  it('becomes a bottom sheet with 完成選擇 and × on phones (< 640px)', async () => {
    stubPhone();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    const sheet = await screen.findByTestId('onboarding-picker-sheet');
    expect(screen.queryByTestId('onboarding-picker-popover')).toBeNull();
    expect(sheet).toHaveAccessibleName('搜尋並選擇技能');
    expect(sheet).toHaveClass('rounded-t-2xl', 'max-h-[calc(100%-32px)]');
    expect(
      within(sheet).getByRole('heading', { name: '搜尋並選擇技能' })
    ).toBeVisible();
    expect(within(sheet).getByRole('button', { name: /技能/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(
      within(sheet).getByText('已選 0 項，最多 10 項')
    ).toBeInTheDocument();
    expect(
      within(sheet).getByRole('button', { name: '關閉' })
    ).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole('checkbox', { name: '技能2' }));
    expect(onChange).toHaveBeenLastCalledWith(['skill_2']);
    fireEvent.click(within(sheet).getByRole('button', { name: '完成選擇' }));
    await waitFor(() =>
      expect(screen.queryByTestId('onboarding-picker-sheet')).toBeNull()
    );
    // The pick stays.
    expect(screen.getByText('技能2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增技能' })).toHaveFocus();
  });

  it.each(['default', 'editor'] as const)(
    'leaves the %s picker as it was: transparent popover, collapsed groups, old footer, no sheet on phones',
    async (variant) => {
      stubPhone();
      render(<Controlled variant={variant} initial={['skill_0']} />);
      fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveClass('border-0', 'bg-transparent', 'shadow-lg');
      expect(dialog).not.toHaveClass('overflow-auto');
      expect(dialog).not.toHaveAttribute('aria-label');
      expect(screen.queryByTestId('onboarding-picker-popover')).toBeNull();
      expect(screen.queryByTestId('onboarding-picker-sheet')).toBeNull();
      expect(
        within(dialog).getByRole('button', { name: /技能/ })
      ).toHaveAttribute('aria-expanded', 'false');
      expect(within(dialog).getByText('已選 1 / 10')).toBeInTheDocument();
      expect(within(dialog).queryByText(/最多 10 項/)).toBeNull();
      expect(
        within(dialog).queryByRole('button', { name: '完成選擇' })
      ).toBeNull();
    }
  );
});

// Counts and picker names are decided by the variant and `pickerTitle`, not by
// callers passing `countText=""` (#1021 review).
describe('CompactCategoryPicker onboarding defaults (#1021)', () => {
  it.each(['onboarding', 'mentor-onboarding'] as const)(
    'the %s variant renders no count line unless countText is given',
    (variant) => {
      const { rerender } = render(
        <CompactCategoryPicker
          categories={CATEGORIES}
          value={['uiux']}
          onChange={vi.fn()}
          addLabel="新增職位"
          variant={variant}
        />
      );
      expect(screen.queryByText(/已選 \d+ \/ 10/)).toBeNull();
      rerender(
        <CompactCategoryPicker
          categories={CATEGORIES}
          value={['uiux']}
          onChange={vi.fn()}
          addLabel="新增職位"
          variant={variant}
          countText="已選 1 / 10"
        />
      );
      expect(screen.getByText('已選 1 / 10')).toBeInTheDocument();
    }
  );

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

  it('names the mentor picker by pickerTitle, falling back to addLabel', async () => {
    const { unmount } = render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        addLabel="新增服務"
        pickerTitle="自訂的選擇器名稱"
        variant="mentor-onboarding"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '新增服務' }));
    expect(await screen.findByRole('dialog')).toHaveAccessibleName(
      '自訂的選擇器名稱'
    );
    unmount();

    render(
      <CompactCategoryPicker
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        addLabel="新增服務"
        variant="mentor-onboarding"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '新增服務' }));
    expect(await screen.findByRole('dialog')).toHaveAccessibleName(
      '搜尋並選擇服務'
    );
  });
});
