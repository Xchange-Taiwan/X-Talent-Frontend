import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import { Form, FormField } from '@/components/ui/form';
import { INVALID_BORDER_CLASSES } from '@/lib/ui/invalidStyles';
import {
  createProfileFormSchema,
  defaultValues,
  type educationSchema,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { EducationSection, SchoolComboboxField } from './educationSection';

interface FormValues {
  school: string;
}

function Harness({ defaultValue = '' }: { defaultValue?: string }) {
  const form = useForm<FormValues>({ defaultValues: { school: defaultValue } });
  return (
    <Form {...form}>
      <form>
        <FormField
          control={form.control}
          name="school"
          render={({ field }) => <SchoolComboboxField field={field} />}
        />
      </form>
    </Form>
  );
}

const SEARCH_PLACEHOLDER = '搜尋學校...';

describe('SchoolComboboxField', () => {
  it('lists known schools when opened', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('combobox'));

    await waitFor(() => {
      expect(screen.getByText('國立臺灣大學')).toBeInTheDocument();
    });
  });

  it('filters the list as the user types', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => screen.getByPlaceholderText(SEARCH_PLACEHOLDER));

    fireEvent.change(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), {
      target: { value: '成功' },
    });

    await waitFor(() => {
      expect(screen.getByText('國立成功大學')).toBeInTheDocument();
      expect(screen.queryByText('國立臺灣大學')).not.toBeInTheDocument();
    });
  });

  it('offers to create a custom school when nothing matches, and selecting it sets the value', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => screen.getByPlaceholderText(SEARCH_PLACEHOLDER));

    fireEvent.change(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), {
      target: { value: 'MIT' },
    });

    await waitFor(() => {
      expect(screen.getByText('新增「MIT」')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('新增「MIT」'));

    await waitFor(() => {
      expect(screen.getByRole('combobox')).toHaveTextContent('MIT');
    });
  });

  it('does not offer to create a school that already exactly matches the list', async () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => screen.getByPlaceholderText(SEARCH_PLACEHOLDER));

    fireEvent.change(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), {
      target: { value: '國立臺灣大學' },
    });

    await waitFor(() => {
      expect(screen.getByText('國立臺灣大學')).toBeInTheDocument();
      expect(screen.queryByText(/^新增「/)).not.toBeInTheDocument();
    });
  });

  it('gets the shared red border (also on hover) when its field is invalid (#1005)', async () => {
    function InvalidHarness() {
      const form = useForm<FormValues>({ defaultValues: { school: '' } });
      React.useEffect(() => {
        form.setError('school', { type: 'manual', message: '請選擇學校' });
      }, [form]);
      return (
        <Form {...form}>
          <form>
            <FormField
              control={form.control}
              name="school"
              render={({ field }) => <SchoolComboboxField field={field} />}
            />
          </form>
        </Form>
      );
    }
    render(<InvalidHarness />);

    const trigger = screen.getByRole('combobox');
    await waitFor(() =>
      expect(trigger).toHaveAttribute('aria-invalid', 'true')
    );
    for (const cls of INVALID_BORDER_CLASSES.split(' ')) {
      expect(trigger).toHaveClass(cls);
    }
  });

  it('discards an unconfirmed typed value when the popover closes without an explicit pick', async () => {
    render(<Harness defaultValue="國立臺灣大學" />);

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => screen.getByPlaceholderText(SEARCH_PLACEHOLDER));

    fireEvent.change(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), {
      target: { value: 'MIT' },
    });
    fireEvent.keyDown(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), {
      key: 'Escape',
      code: 'Escape',
    });

    await waitFor(() => {
      expect(screen.getByRole('combobox')).toHaveTextContent('國立臺灣大學');
    });
  });
});

type EducationEntry = z.infer<typeof educationSchema>;

function EducationSectionHarness({
  initialItems = [],
  isMentor = true,
  analyticsFeature,
}: {
  initialItems?: EducationEntry[];
  isMentor?: boolean;
  analyticsFeature?: 'profile' | 'onboarding';
}) {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(isMentor)),
    defaultValues: {
      ...defaultValues,
      is_mentor: isMentor,
      educations: initialItems,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <EducationSection
          form={form}
          isMentor={isMentor}
          analyticsFeature={analyticsFeature}
        />
      </form>
    </Form>
  );
}

describe('EducationSection (#959)', () => {
  it('shows the mentor subtitle in the editor but not in the wizard (#1008)', () => {
    const subtitle = '補充與服務主題相關的背景。';
    const { unmount } = render(<EducationSectionHarness />);
    expect(screen.getByText(subtitle)).toBeInTheDocument();
    unmount();
    render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <EducationSectionHarness />
      </SectionLayoutProvider>
    );
    expect(screen.queryByText(subtitle)).not.toBeInTheDocument();
  });

  it('styles 移除 as the pale-red soft button while the 確認 confirm stays solid destructive (#1061)', () => {
    render(<EducationSectionHarness isMentor={false} />);
    fireEvent.click(screen.getByRole('button', { name: '新增教育經歷' }));

    const remove = screen.getByRole('button', { name: '移除' });
    expect(remove).toHaveClass(
      'bg-status-error-surface',
      'text-status-error-text',
      'font-normal',
      'h-11',
      'rounded-2xl'
    );
    expect(remove).not.toHaveClass('bg-status-error-default');

    fireEvent.click(remove);
    expect(screen.getByRole('button', { name: '確認' })).toHaveClass(
      'bg-status-error-default',
      'text-text-white'
    );
  });

  it('keeps focus on the list after removing an entry (#1007 QA)', async () => {
    render(<EducationSectionHarness isMentor={false} />);
    const add = screen.getByRole('button', { name: '新增教育經歷' });
    fireEvent.click(add);
    fireEvent.click(add);
    fireEvent.click(add);

    // Third of three: the previous (2nd) card's 調整順序 button.
    fireEvent.click(screen.getAllByRole('button', { name: '移除' })[2]);
    fireEvent.click(screen.getByRole('button', { name: '確認' }));
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: '調整第 2 筆教育經歷順序' })
      );
    });

    // First card: no previous card, so 新增教育經歷.
    fireEvent.click(screen.getAllByRole('button', { name: '移除' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '確認' }));
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: '新增教育經歷' })
      );
    });
  });
  it('shows empty guidance for Mentor, adds education entries, reorders via 調整順序, and allows Mentee to delete their last optional entry', async () => {
    const { unmount } = render(<EducationSectionHarness isMentor />);
    expect(screen.getByText('請新增至少一項教育經歷')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '新增教育經歷' }));
    await waitFor(() => {
      expect(screen.getByLabelText('主修')).toHaveValue('');
    });
    expect(
      screen.queryByRole('button', { name: '移除' })
    ).not.toBeInTheDocument();
    unmount();

    const twoEntries: EducationEntry[] = [
      {
        id: 1,
        school: '國立臺灣大學',
        subject: '資訊工程學系',
        education_period_start: '2016',
        education_period_end: '2020',
      },
      {
        id: 2,
        school: '國立成功大學',
        subject: '電機工程學系',
        education_period_start: '2020',
        education_period_end: '2022',
      },
    ];

    const { unmount: unmountTwo } = render(
      <EducationSectionHarness initialItems={twoEntries} isMentor />
    );
    expect(screen.getByText('第 1 筆／共 2 筆')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: '調整第 1 筆教育經歷順序' })
    );
    fireEvent.click(screen.getByRole('button', { name: '移到最後' }));
    await waitFor(() => {
      expect(screen.getAllByLabelText('主修')[0]).toHaveValue('電機工程學系');
    });
    unmountTwo();

    // Mentee can delete their sole optional education entry
    render(
      <EducationSectionHarness
        initialItems={[twoEntries[0]]}
        isMentor={false}
      />
    );
    // The editor marks only required fields; no 選填 badge (#1009 Q12).
    expect(screen.queryByText('選填')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '移除' }));
    fireEvent.click(screen.getByRole('button', { name: '確認' }));
    await waitFor(() => {
      expect(screen.queryByLabelText('主修')).not.toBeInTheDocument();
    });
  });

  it.each([true, false])(
    'adds a second entry even while the first one is still empty (#1005, isMentor=%s)',
    async (isMentor) => {
      render(<EducationSectionHarness isMentor={isMentor} />);
      const addButton = screen.getByRole('button', { name: '新增教育經歷' });

      fireEvent.click(addButton);
      await waitFor(() => {
        expect(screen.getAllByLabelText('主修')).toHaveLength(1);
      });
      fireEvent.click(addButton);
      await waitFor(() => {
        expect(screen.getAllByLabelText('主修')).toHaveLength(2);
      });
      expect(screen.getByText('第 2 筆／共 2 筆')).toBeInTheDocument();
    }
  );

  it('lays the card out with the Design Hub editor metrics and an even field rhythm (#1007, #1005)', () => {
    render(
      <EducationSectionHarness
        isMentor={false}
        initialItems={[
          {
            id: 1,
            school: '國立臺灣大學',
            subject: '資訊工程學系',
            education_period_start: '2016',
            education_period_end: '2020',
          },
        ]}
      />
    );

    expect(screen.getByTestId('education-card')).toHaveClass(
      'bg-background-white',
      'border-background-border',
      'shadow-experience-card'
    );
    const grid = screen.getByTestId('education-fields');
    expect(grid).toHaveClass('grid', 'gap-y-6');
    for (const item of Array.from(grid.children)) {
      expect(item.className).not.toMatch(/(^|\s)(md:)?mb-\d/);
      // Flex gap, not space-y: Radix Select's hidden <select> is the last
      // child, so space-y added 8px under every select.
      expect(item).toHaveClass('gap-2');
      expect(item).not.toHaveClass('space-y-2');
    }
    for (const name of ['主修', '學校名稱', '開始年份', '結束年份']) {
      expect(screen.getByText(name, { selector: 'label' })).toHaveClass(
        'text-13',
        'font-medium'
      );
    }
    // Shared Q10 fields (#1010): 16px radius, #76808F border, 48px / 16px
    // text on mobile, 44px / 14px from md.
    for (const label of ['主修', '開始年份', '學校名稱']) {
      const control = screen.getByLabelText(label);
      expect(control).toHaveClass(
        'rounded-2xl',
        'border-text-tertiary',
        'h-12',
        'md:h-11',
        'text-base',
        'md:text-sm'
      );
      expect(control).not.toHaveClass('rounded-lg');
      expect(control).not.toHaveClass('min-h-[44px]');
    }
  });

  it('renders the 學校名稱 combobox like the other selects (#1010)', () => {
    render(<Harness />);
    const trigger = screen.getByRole('combobox', { name: '學校名稱' });
    // Same 12px side padding, chevron-down and 2px brand-700 ring as the
    // shared SelectTrigger / ComboboxField.
    expect(trigger).toHaveClass(
      'px-3',
      'focus-visible:ring-brand-700',
      'focus-visible:ring-offset-0'
    );
    expect(trigger.querySelector('svg.lucide-chevron-down')).not.toBeNull();
    expect(trigger.querySelector('svg.lucide-chevrons-up-down')).toBeNull();
    // Placeholder stays text-tertiary grey.
    expect(screen.getByRole('combobox')).toHaveTextContent('請選擇');
    expect(screen.getByText('請選擇')).toHaveClass('text-text-tertiary');
  });
});

describe('EducationSection analytics (#1055)', () => {
  it('tags the remove button', () => {
    render(
      <EducationSectionHarness
        isMentor={false}
        initialItems={[
          {
            id: 1,
            school: '測試大學',
            subject: '測試學系',
            education_period_start: '2016',
            education_period_end: '2020',
          },
        ]}
      />
    );

    const remove = screen.getByRole('button', { name: '移除' });
    expect(remove).toHaveAttribute(
      'data-analytics-click',
      'profile_edit_remove_education'
    );
    expect(remove).toHaveAttribute(
      'data-analytics-location',
      'education_section'
    );
    expect(remove).toHaveAttribute('data-analytics-feature', 'profile');
  });

  it('tags the remove flow as onboarding inside the mentor wizard', () => {
    render(
      <EducationSectionHarness
        isMentor={false}
        analyticsFeature="onboarding"
        initialItems={[
          {
            id: 1,
            school: '測試大學',
            subject: '測試學系',
            education_period_start: '2016',
            education_period_end: '2020',
          },
        ]}
      />
    );

    const remove = screen.getByRole('button', { name: '移除' });
    expect(remove).toHaveAttribute('data-analytics-feature', 'onboarding');
    fireEvent.click(remove);
    expect(screen.getByRole('button', { name: '確認' })).toHaveAttribute(
      'data-analytics-feature',
      'onboarding'
    );
    expect(screen.getByRole('button', { name: '取消' })).toHaveAttribute(
      'data-analytics-feature',
      'onboarding'
    );
  });
});
