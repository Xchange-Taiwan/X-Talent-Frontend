import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  type Category,
  CategoryMultiSelect,
} from '@/components/ui/category-multi-select';

const CATEGORIES: Category[] = [
  {
    key: 'fruits',
    label: '水果',
    options: [
      { value: 'apple', label: '蘋果' },
      { value: 'banana', label: '香蕉' },
    ],
  },
];

const mockCategories: Category[] = [
  {
    key: 'tech',
    label: '科技資訊',
    options: [
      { value: 'frontend', label: '前端開發' },
      { value: 'backend', label: '後端開發' },
    ],
  },
  {
    key: 'design',
    label: '視覺設計',
    options: [
      { value: 'uiux', label: 'UI/UX 設計' },
      { value: 'graphic', label: '平面設計' },
    ],
  },
];

describe('CategoryMultiSelect', () => {
  it('renders search input and category labels correctly', () => {
    render(
      <CategoryMultiSelect
        categories={mockCategories}
        value={[]}
        onChange={() => {}}
      />
    );

    expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
    expect(screen.getByText('科技資訊')).toBeInTheDocument();
    expect(screen.getByText('視覺設計')).toBeInTheDocument();
  });

  it('filters list items when typing in search input', () => {
    render(
      <CategoryMultiSelect
        categories={mockCategories}
        value={[]}
        onChange={() => {}}
      />
    );

    const input = screen.getByPlaceholderText('Search...');
    fireEvent.change(input, { target: { value: '前端' } });

    expect(screen.getByText('前端開發')).toBeInTheDocument();
    expect(screen.queryByText('UI/UX 設計')).not.toBeInTheDocument();
  });

  it('respects flat layout rendering flat without collapsing headers', () => {
    render(
      <CategoryMultiSelect
        categories={mockCategories}
        flat={true}
        value={[]}
        onChange={() => {}}
      />
    );

    expect(screen.queryByText('科技資訊')).not.toBeInTheDocument();
    expect(screen.getByText('前端開發')).toBeInTheDocument();
    expect(screen.getByText('平面設計')).toBeInTheDocument();
  });

  it('selects and deselects options correctly on click', () => {
    const handleChange = vi.fn();

    render(
      <CategoryMultiSelect
        categories={mockCategories}
        flat={true}
        value={['frontend']}
        onChange={handleChange}
      />
    );

    const checkbox = screen.getByRole('checkbox', { name: '平面設計' });
    fireEvent.click(checkbox);
    expect(handleChange).toHaveBeenCalledWith(['frontend', 'graphic']);

    const selectedCheckbox = screen.getByRole('checkbox', { name: '前端開發' });
    fireEvent.click(selectedCheckbox);
    expect(handleChange).toHaveBeenCalledWith([]);
  });

  it('enforces maximum selection limit correctly', () => {
    const handleChange = vi.fn();

    render(
      <CategoryMultiSelect
        categories={mockCategories}
        flat={true}
        value={['frontend', 'backend']}
        maxSelected={2}
        onChange={handleChange}
      />
    );

    // Flat list of UI/UX design should be disabled since max selection of 2 is reached
    const checkbox = screen.getByRole('checkbox', { name: 'UI/UX 設計' });
    expect(checkbox).toBeDisabled();

    fireEvent.click(checkbox);
    expect(handleChange).not.toHaveBeenCalled();
  });
});

describe('CategoryMultiSelect disabled state', () => {
  it('disables the search input when disabled', () => {
    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        disabled
      />
    );

    expect(screen.getByPlaceholderText('Search...')).toBeDisabled();
  });

  it('does not expand a category or call onChange when clicking the category header while disabled', async () => {
    const onChange = vi.fn();
    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={[]}
        onChange={onChange}
        disabled
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /水果/ }));

    expect(screen.queryByText('蘋果')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not toggle a selected option when clicking it while disabled', async () => {
    const onChange = vi.fn();
    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        flat
        value={['apple']}
        onChange={onChange}
        disabled
      />
    );

    const checkbox = screen.getByRole('checkbox', { name: '蘋果' });
    expect(checkbox).toBeDisabled();

    await userEvent.click(screen.getByText('蘋果'));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('allows expanding categories and toggling options when enabled', async () => {
    const onChange = vi.fn();
    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={[]}
        onChange={onChange}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /水果/ }));
    await userEvent.click(screen.getByText('蘋果'));

    expect(onChange).toHaveBeenCalledWith(['apple']);
  });
});

describe('CategoryMultiSelect expanded and footer options (#1021)', () => {
  it('keeps groups collapsed by default, with aria-expanded on the header', () => {
    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /水果/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByText('蘋果')).not.toBeInTheDocument();
  });

  it('starts every group expanded with defaultExpanded and still lets the user collapse one', async () => {
    render(
      <CategoryMultiSelect
        categories={mockCategories}
        value={[]}
        onChange={vi.fn()}
        defaultExpanded
      />
    );
    expect(screen.getByText('前端開發')).toBeInTheDocument();
    expect(screen.getByText('UI/UX 設計')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /科技資訊/ }));
    expect(screen.queryByText('前端開發')).not.toBeInTheDocument();
    expect(screen.getByText('UI/UX 設計')).toBeInTheDocument();
  });

  it('renders no footer when limitHelperText returns an empty string', () => {
    const { rerender } = render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={['apple']}
        onChange={vi.fn()}
        limitHelperText={() => ''}
      />
    );
    expect(screen.queryByText(/已選/)).not.toBeInTheDocument();
    rerender(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={['apple']}
        onChange={vi.fn()}
      />
    );
    // The default footer is unchanged.
    expect(screen.getByText('已選 1 / 10')).toBeInTheDocument();
  });
});

describe('CategoryMultiSelect density (#1021)', () => {
  const renderDensity = (density?: 'default' | 'responsive') =>
    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        searchPlaceholder="搜尋"
        density={density}
        searchInputClassName="placeholder:tracking-[0.02em]"
        defaultExpanded
      />
    );

  it('default keeps the shared 48px / 44px search box and plain rows', () => {
    renderDensity();
    const input = screen.getByPlaceholderText('搜尋');
    expect(input).toHaveClass('h-12', 'md:h-11');
    expect(screen.getByText('蘋果').closest('label')).not.toHaveClass(
      'min-h-11'
    );
  });

  it('responsive: 44px search box and rows on phones, 40px from sm, plus extra input classes (#1069)', () => {
    renderDensity('responsive');
    const input = screen.getByPlaceholderText('搜尋');
    expect(input).toHaveClass('h-11', 'sm:h-10', 'md:h-10');
    expect(input).toHaveClass(
      'text-text-primary',
      'placeholder:tracking-[0.02em]'
    );
    expect(input).not.toHaveClass('h-12');
    expect(input).not.toHaveClass('md:h-11');
    expect(screen.getByText('蘋果').closest('label')).toHaveClass(
      'min-h-11',
      'max-sm:px-[18px]',
      'sm:min-h-10'
    );
    // The scrolling list would clip a focus ring drawn outside the header.
    expect(screen.getByRole('button', { name: /水果/ })).toHaveClass(
      'focus-visible:ring-inset'
    );
  });

  it('caps the option list at 320px unless listClassName replaces the cap', () => {
    const list = () => screen.getByText('蘋果').closest('.overflow-y-auto');
    const { unmount } = renderDensity();
    expect(list()).toHaveClass('max-h-80');
    unmount();

    render(
      <CategoryMultiSelect
        categories={CATEGORIES}
        value={[]}
        onChange={vi.fn()}
        listClassName="min-h-0 flex-1"
        defaultExpanded
      />
    );
    expect(list()).toHaveClass('min-h-0', 'flex-1');
    expect(list()).not.toHaveClass('max-h-80');
  });
});
