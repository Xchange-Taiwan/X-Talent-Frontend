import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';

import MentorFilterDropdown, {
  FilterOptions,
  SelectFilters,
} from './MentorFilterDropdown';

const mockFilterOptions: FilterOptions = {
  filter_skills: {
    name: '專業技能',
    options: [
      { label: '前端開發', value: 'frontend' },
      { label: '後端開發', value: 'backend' },
    ],
  },
  filter_topics: {
    name: '諮詢主題',
    options: [
      { label: '職涯規劃', value: 'career' },
      { label: '履歷健檢', value: 'resume' },
    ],
  },
};

const defaultProps = {
  filterOptions: mockFilterOptions,
  selectOptions: {},
  onChange: vi.fn(),
};

describe('MentorFilterDropdown', () => {
  it('renders the trigger button with the expected text and icons', () => {
    render(<MentorFilterDropdown {...defaultProps} />);

    // Check if the button with text "篩選" is rendered
    const triggerBtn = screen.getByRole('button', { name: /篩選/i });
    expect(triggerBtn).toBeInTheDocument();

    // Check that standard button classes (outline variant and focus ring classes) are present
    expect(triggerBtn).toHaveClass('border');
    expect(triggerBtn).toHaveClass('border-background-border');
    expect(triggerBtn).toHaveClass('bg-background-white');

    // Confirm the shared Button's single no-offset focus ring (#1010)
    for (const cls of FOCUS_RING_NO_OFFSET_CLASSES.split(' ')) {
      if (cls) {
        expect(triggerBtn).toHaveClass(cls);
      }
    }
  });

  it('opens popover on click and shows filter groups', () => {
    render(<MentorFilterDropdown {...defaultProps} />);

    const triggerBtn = screen.getByRole('button', { name: /篩選/i });
    fireEvent.click(triggerBtn);

    // Filter labels are inside the popover content
    expect(screen.getByText('專業技能')).toBeInTheDocument();
    expect(screen.getByText('諮詢主題')).toBeInTheDocument();
  });

  it('allows selecting option and calling onChange on apply', () => {
    const handleChange = vi.fn();
    render(<MentorFilterDropdown {...defaultProps} onChange={handleChange} />);

    // Open main popover
    const triggerBtn = screen.getByRole('button', { name: /篩選/i });
    fireEvent.click(triggerBtn);

    // Find the Select triggers (comboboxes) inside the popover
    const selects = screen.getAllByRole('combobox');
    expect(selects.length).toBe(2);

    // Click the first select trigger (專業技能) to open its options
    fireEvent.click(selects[0]);

    const listbox = screen.getByRole('listbox');
    expect(listbox).toHaveAttribute('data-side', 'bottom');
    expect(listbox).toHaveClass('max-h-60');

    // Click the option '前端開發'
    const option = screen.getByText('前端開發');
    fireEvent.click(option);

    // Click Apply button ("套用") and verify declarative analytics attributes
    const applyBtn = screen.getByRole('button', { name: '套用' });
    expect(applyBtn).toHaveAttribute(
      'data-analytics-event',
      'mentor_pool_filter_apply'
    );
    expect(applyBtn).toHaveAttribute(
      'data-analytics-param-filter-type',
      'filter_skills'
    );
    expect(applyBtn).toHaveAttribute(
      'data-analytics-param-filter-value',
      'frontend'
    );
    fireEvent.click(applyBtn);

    // Verify change is propagated with selected option
    expect(handleChange).toHaveBeenCalledWith({
      filter_skills: { name: '專業技能', value: 'frontend' },
    });
  });

  it('clears selection when "清除全部" is clicked', () => {
    const preselected: SelectFilters = {
      filter_skills: { name: '專業技能', value: 'frontend' },
    };
    const handleChange = vi.fn();
    render(
      <MentorFilterDropdown
        {...defaultProps}
        selectOptions={preselected}
        onChange={handleChange}
      />
    );

    // Open main popover
    const triggerBtn = screen.getByRole('button', { name: /篩選/i });
    fireEvent.click(triggerBtn);

    // Verify initial option is displayed on the select trigger button
    const selects = screen.getAllByRole('combobox');
    expect(selects[0]).toHaveTextContent('前端開發');

    // Click "清除全部" button
    const clearBtn = screen.getByRole('button', { name: '清除全部' });
    fireEvent.click(clearBtn);

    // Click "套用" to submit the empty pending filters
    const applyBtn = screen.getByRole('button', { name: '套用' });
    fireEvent.click(applyBtn);

    expect(handleChange).toHaveBeenCalledWith({});
  });

  it('resets uncommitted dirty draft when dismissed via Escape and reopened (#976)', () => {
    const handleChange = vi.fn();
    render(<MentorFilterDropdown {...defaultProps} onChange={handleChange} />);

    const triggerBtn = screen.getByRole('button', { name: /篩選/i });
    fireEvent.click(triggerBtn);

    // Select '前端開發' without clicking "套用"
    const selects = screen.getAllByRole('combobox');
    fireEvent.click(selects[0]);
    fireEvent.click(screen.getByText('前端開發'));
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('前端開發');

    // Dismiss popover via Escape without applying
    fireEvent.keyDown(screen.getAllByRole('combobox')[0], {
      key: 'Escape',
      code: 'Escape',
    });
    expect(
      screen.queryByRole('button', { name: '套用' })
    ).not.toBeInTheDocument();
    expect(handleChange).not.toHaveBeenCalled();

    // Reopen popover -> uncommitted selection must be discarded back to committed empty state
    fireEvent.click(triggerBtn);
    const reopenedSelects = screen.getAllByRole('combobox');
    expect(reopenedSelects[0]).toHaveTextContent('請選擇專業技能');
    expect(reopenedSelects[0]).not.toHaveTextContent('前端開發');
  });

  it('restores committed selectOptions on reopen after uncommitted clear or edit is dismissed, and picks up external selectOptions updates (#976)', () => {
    const handleChange = vi.fn();
    const committed: SelectFilters = {
      filter_skills: { name: '專業技能', value: 'frontend' },
    };
    const { rerender } = render(
      <MentorFilterDropdown
        {...defaultProps}
        selectOptions={committed}
        onChange={handleChange}
      />
    );

    const triggerBtn = screen.getByRole('button', { name: /篩選/i });
    fireEvent.click(triggerBtn);
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('前端開發');

    // Click "清除全部" in draft, then press Escape instead of "套用"
    fireEvent.click(screen.getByRole('button', { name: '清除全部' }));
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent(
      '請選擇專業技能'
    );

    fireEvent.keyDown(screen.getByRole('button', { name: '清除全部' }), {
      key: 'Escape',
      code: 'Escape',
    });
    expect(handleChange).not.toHaveBeenCalled();

    // Reopen -> committed '前端開發' is restored
    fireEvent.click(triggerBtn);
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('前端開發');

    // Close via Escape, then simulate external badge removal updating selectOptions to {}
    fireEvent.keyDown(screen.getByRole('button', { name: '套用' }), {
      key: 'Escape',
      code: 'Escape',
    });
    rerender(
      <MentorFilterDropdown
        {...defaultProps}
        selectOptions={{}}
        onChange={handleChange}
      />
    );

    fireEvent.click(triggerBtn);
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent(
      '請選擇專業技能'
    );
  });
});
