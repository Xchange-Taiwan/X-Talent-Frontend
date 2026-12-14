import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import type { Category } from '@/components/ui/category-multi-select';
import { Form } from '@/components/ui/form';

import { CategoryMultiSelectField } from './CategoryMultiSelectField';

const CATEGORIES: Category[] = [
  {
    key: 'career',
    label: '職涯',
    options: [
      { value: 'resume', label: '履歷健檢' },
      { value: 'interview', label: '模擬面試' },
    ],
  },
];

interface Values {
  have_topic: string[];
}

function Harness({ variant }: { variant?: 'mentor-onboarding' }) {
  const form = useForm<Values>({
    defaultValues: { have_topic: ['resume', 'interview'] },
  });
  return (
    <Form {...form}>
      <form>
        <CategoryMultiSelectField
          form={form}
          name="have_topic"
          categories={CATEGORIES}
          maxSelected={10}
          addLabel="新增服務"
          searchPlaceholder="搜尋服務"
          variant={variant}
        />
      </form>
    </Form>
  );
}

describe('CategoryMultiSelectField (#1007)', () => {
  it('uses the profile editor picker look by default', () => {
    render(<Harness />);

    const chip = screen.getByText('履歷健檢').closest('li');
    expect(chip).toHaveClass('min-h-10', 'font-normal');
    expect(chip).not.toHaveClass('font-medium');
    // 48px on mobile, 44px from md (#1010).
    expect(screen.getByRole('button', { name: '新增服務' })).toHaveClass(
      'h-12',
      'md:h-11'
    );
    expect(screen.getByText('已選 2 / 10')).toHaveClass(
      'text-right',
      'text-text-secondary'
    );
  });

  it('keeps the wizard picker look inside a multi-step page', () => {
    render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <Harness />
      </SectionLayoutProvider>
    );

    const chip = screen.getByText('履歷健檢').closest('li');
    expect(chip).toHaveClass('min-h-[38px]', 'font-medium');
    expect(chip).not.toHaveClass('min-h-10');
    expect(screen.getByRole('button', { name: '新增服務' })).toHaveClass(
      'min-h-[42px]'
    );
    const count = screen.getByText('已選 2 / 10');
    expect(count).toHaveClass('text-text-tertiary');
    expect(count).not.toHaveClass('text-right');
  });

  it('keeps the anchored popover by default: collapsed groups, no 完成 or ×', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '新增服務' }));
    const popover = screen.getByRole('dialog');
    expect(
      within(popover).getByRole('button', { name: /職涯/ })
    ).toHaveAttribute('aria-expanded', 'false');
    expect(within(popover).queryByRole('button', { name: '完成' })).toBeNull();
    expect(within(popover).queryByRole('button', { name: '關閉' })).toBeNull();
    expect(screen.queryByTestId('category-picker-dialog')).toBeNull();
  });

  it('opens the mentor onboarding picker with variant "mentor-onboarding" (#1021)', async () => {
    render(<Harness variant="mentor-onboarding" />);
    // Count after the field label, not under the button.
    expect(screen.queryByText('已選 2 / 10')).toBeNull();
    expect(screen.getByText('履歷健檢').closest('li')).toHaveClass(
      'min-h-[38px]'
    );
    fireEvent.click(screen.getByRole('button', { name: '新增服務' }));
    const popover = await screen.findByTestId('onboarding-picker-popover');
    expect(
      within(popover).getByRole('button', { name: /職涯/ })
    ).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(popover).getByText('已選 2 項，最多 10 項')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('category-picker-dialog')).toBeNull();
  });
});
