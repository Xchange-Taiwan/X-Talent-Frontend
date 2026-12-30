import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import { Form } from '@/components/ui/form';
import { FOCUS_RING_STRONG_COLOR_CLASSES } from '@/lib/ui/focusRing';
import {
  createProfileFormSchema,
  defaultValues,
  type jobSchema,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { JobExperienceSection } from './JobExperienceSection';

type JobExperience = z.infer<typeof jobSchema>;

/**
 * The work-experience shape reused across nearly every test below - a
 * factory keeps each test focused on the one field it's actually varying
 * instead of restating the whole object.
 */
function createMockExperience(
  overrides: Partial<JobExperience> = {}
): JobExperience {
  return {
    id: 1,
    job: '工程師 A',
    company: '公司 A',
    job_period_start: '2020',
    job_period_end: '2022',
    industry: 'TECH',
    job_location: 'TWN',
    description: '',
    is_primary: true,
    ...overrides,
  };
}

function Harness({
  defaultValue = [],
  isMentor = true,
  validateOnMount = false,
  analyticsFeature,
}: {
  defaultValue?: JobExperience[];
  isMentor?: boolean;
  validateOnMount?: boolean;
  analyticsFeature?: 'profile' | 'onboarding';
}) {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(isMentor)),
    defaultValues: {
      ...defaultValues,
      is_mentor: isMentor,
      work_experiences: defaultValue,
    },
  });

  const { trigger } = form;
  useEffect(() => {
    if (validateOnMount) {
      void trigger('work_experiences');
    }
  }, [trigger, validateOnMount]);

  const industries = [{ subject: '科技業', subject_group: 'TECH' }];
  const locations = [{ value: 'TWN', text: '台灣' }];

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <JobExperienceSection
          industries={industries}
          locations={locations}
          form={form}
          isMentor={isMentor}
          analyticsFeature={analyticsFeature}
        />
      </form>
    </Form>
  );
}

describe('JobExperienceSection', () => {
  it('shows the mentor subtitle in the editor but not in the wizard (#1008)', () => {
    const subtitle = '補充與專業相關的工作經歷。';
    const { unmount } = render(<Harness />);
    expect(screen.getByText(subtitle)).toBeInTheDocument();
    unmount();
    render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <Harness />
      </SectionLayoutProvider>
    );
    expect(screen.queryByText(subtitle)).not.toBeInTheDocument();
  });

  it('renders the "工作經驗" title', () => {
    render(<Harness />);
    expect(screen.getByText('工作經驗')).toBeInTheDocument();
  });

  it('renders correctly for mentee (isMentor = false)', () => {
    render(<Harness isMentor={false} />);
    expect(screen.getByText('工作經驗')).toBeInTheDocument();
  });

  it('shows the mentee title as plain 「工作經驗」: no 選填 badge, no red * (#1009 Q12)', () => {
    render(<Harness isMentor={false} />);
    const title = screen.getByText('工作經驗');
    expect(title.textContent).toBe('工作經驗');
    expect(screen.queryByText('選填')).not.toBeInTheDocument();
  });

  it('keeps the red * on the mentor title, where work experience is required', () => {
    render(<Harness isMentor />);
    const title = screen.getByText('工作經驗');
    expect(title.querySelector('[aria-hidden="true"]')).toHaveTextContent('*');
  });

  it('renders existing work experiences correctly', () => {
    const existing = [
      createMockExperience({
        job: '資深工程師',
        company: '測試科技公司',
        job_period_end: 'now',
        description: '負責前端架構開發',
      }),
    ];

    render(<Harness defaultValue={existing} />);

    expect(screen.getByLabelText('職稱')).toHaveValue('資深工程師');
    expect(screen.getByLabelText('公司名稱')).toHaveValue('測試科技公司');
    expect(screen.getByLabelText('描述')).toHaveValue('負責前端架構開發');
  });

  it('adds a new empty work experience when clicking the plus button', async () => {
    render(<Harness defaultValue={[]} />);

    // Click add button
    const addButton = screen.getByRole('button', { name: '新增工作經驗' });
    fireEvent.click(addButton);

    await waitFor(() => {
      expect(screen.getByLabelText('職稱')).toHaveValue('');
      expect(screen.getByLabelText('公司名稱')).toHaveValue('');
    });
  });

  it.each([true, false])(
    'adds a second entry even while the first one is still empty (#1005, isMentor=%s)',
    async (isMentor) => {
      render(<Harness defaultValue={[]} isMentor={isMentor} />);
      const addButton = screen.getByRole('button', { name: '新增工作經驗' });

      fireEvent.click(addButton);
      await waitFor(() => {
        expect(screen.getAllByLabelText('職稱')).toHaveLength(1);
      });

      // The first card is still blank: the prototype adds 'entry 2' anyway.
      fireEvent.click(addButton);
      await waitFor(() => {
        expect(screen.getAllByLabelText('職稱')).toHaveLength(2);
      });
      expect(screen.getByText('第 2 筆／共 2 筆')).toBeInTheDocument();
      // Only the first entry starts as the displayed title.
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes[0]).toBeChecked();
      expect(checkboxes[1]).not.toBeChecked();
    }
  );

  it('lays the card out with the Design Hub editor metrics (#1007) and an even field rhythm (#1005)', () => {
    render(
      <Harness defaultValue={[createMockExperience()]} isMentor={false} />
    );

    const card = screen.getByTestId('work-experience-card');
    expect(card).toHaveClass(
      'bg-background-white',
      'border-background-border',
      'shadow-experience-card'
    );

    // Every field sits in one grid with a single row gap, so the vertical
    // spacing is the same between all fields at 390px.
    const grid = screen.getByTestId('work-experience-fields');
    expect(grid).toHaveClass('grid', 'gap-y-6');
    for (const item of Array.from(grid.children)) {
      expect(item.className).not.toMatch(/(^|\s)(md:)?mb-\d/);
      // Flex gap, not space-y: Radix Select's hidden <select> is the last
      // child, so space-y added 8px under every select.
      expect(item).toHaveClass('gap-2');
      expect(item).not.toHaveClass('space-y-2');
    }

    for (const name of [
      '職稱',
      '公司名稱',
      '開始年份',
      '結束年份',
      '產業',
      '地點',
      '描述',
    ]) {
      expect(screen.getByText(name, { selector: 'label' })).toHaveClass(
        'text-13',
        'font-medium'
      );
    }
    for (const control of [
      screen.getByLabelText('職稱'),
      screen.getByLabelText('公司名稱'),
      screen.getByLabelText('開始年份'),
      screen.getByLabelText('結束年份'),
    ]) {
      // Shared Q10 field (#1010): 16px radius, #76808F border, 48px mobile /
      // 44px desktop - no card-only 8px radius / min-height override.
      expect(control).toHaveClass(
        'rounded-2xl',
        'border-text-tertiary',
        'h-12',
        'md:h-11'
      );
      expect(control).not.toHaveClass('rounded-lg');
      expect(control).not.toHaveClass('min-h-[44px]');
    }
    const description = screen.getByLabelText('描述');
    expect(description).toHaveClass(
      'rounded-2xl',
      'px-3.5',
      'py-3',
      'sm:min-h-40'
    );
    expect(description).not.toHaveClass('rounded-lg');

    // Checked state fills the box with the ring colour, so the focus ring
    // turns brand-700 instead of floating on a white offset gap (#1007 QA;
    // see the single-ring test below).
    expect(screen.getByRole('checkbox')).toHaveClass('size-6');
    expect(
      screen.getByText('設為頁面顯示的職稱', { selector: 'label' })
    ).toHaveClass('text-13', 'font-medium');
  });

  it('checks chronological logical date ranges validation (starts after ends)', async () => {
    const invalidDates = [
      createMockExperience({
        job_period_start: '2023',
        job_period_end: '2020', // End before Start!
        description: '負責後端系統開發',
      }),
    ];

    render(<Harness defaultValue={invalidDates} validateOnMount />);

    expect(
      await screen.findByText('開始年份不可大於結束年份')
    ).toBeInTheDocument();
  });

  it('revalidates job_period_end when changing start year Select above and then below end year', async () => {
    const initial = [
      createMockExperience({
        job_period_start: '2021',
        job_period_end: '2022',
        description: '負責後端系統開發',
      }),
    ];

    render(<Harness defaultValue={initial} />);

    expect(
      screen.queryByText('開始年份不可大於結束年份')
    ).not.toBeInTheDocument();

    // Select start year 2025 (> 2022) without submitting the form
    fireEvent.click(screen.getByLabelText('開始年份'));
    fireEvent.click(screen.getByRole('option', { name: '2025' }));

    expect(
      await screen.findByText('開始年份不可大於結束年份')
    ).toBeInTheDocument();

    // Select start year 2020 (< 2022) and verify the error clears automatically
    fireEvent.click(screen.getByLabelText('開始年份'));
    fireEvent.click(screen.getByRole('option', { name: '2020' }));

    await waitFor(() => {
      expect(
        screen.queryByText('開始年份不可大於結束年份')
      ).not.toBeInTheDocument();
    });
  });

  it('does not flag a "至今" (ongoing) position as an invalid date range, regardless of start year', async () => {
    const ongoing = [
      createMockExperience({
        job_period_start: '2023',
        job_period_end: 'now',
        description: '負責後端系統開發',
      }),
    ];

    render(<Harness defaultValue={ongoing} validateOnMount />);

    await waitFor(() => {
      expect(
        screen.queryByText('開始年份不可大於結束年份')
      ).not.toBeInTheDocument();
    });
  });

  it('deletes work experiences on trash button click and reassigns primary', async () => {
    const existing = [
      createMockExperience({ job: '工程師 A', company: '公司 A' }),
      createMockExperience({
        id: 2,
        job: '工程師 B',
        company: '公司 B',
        is_primary: false,
      }),
    ];

    render(<Harness defaultValue={existing} />);

    // Click "移除" on the first experience (index 0)
    const removeButtons = screen.getAllByRole('button', { name: '移除' });
    fireEvent.click(removeButtons[0]);

    // Click "確認" inside the Dialog
    const confirmButton = screen.getByRole('button', { name: '確認' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      // Index 1 (Engineer B) should be kept, and should now be primary and first in list
      expect(screen.getByLabelText('職稱')).toHaveValue('工程師 B');
    });
  });

  it('styles 移除 as the pale-red soft button while the 確認 confirm stays solid destructive (#1061)', () => {
    render(
      <Harness defaultValue={[createMockExperience()]} isMentor={false} />
    );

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

  it('hides the remove button for Mentor sole remaining experience, while allowing Mentee to remove their last optional experience', async () => {
    const existing = [createMockExperience()];

    const { unmount } = render(<Harness defaultValue={existing} isMentor />);
    expect(
      screen.queryByRole('button', { name: '移除' })
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('職稱')).toHaveValue('工程師 A');
    unmount();

    render(<Harness defaultValue={existing} isMentor={false} />);
    const menteeRemoveBtn = screen.getByRole('button', { name: '移除' });
    fireEvent.click(menteeRemoveBtn);
    fireEvent.click(screen.getByRole('button', { name: '確認' }));
    await waitFor(() => {
      expect(screen.queryByLabelText('職稱')).not.toBeInTheDocument();
    });
  });

  it('shows the remove button again once a second experience exists', () => {
    const existing = [
      createMockExperience({ job: '工程師 A', company: '公司 A' }),
      createMockExperience({
        id: 2,
        job: '工程師 B',
        company: '公司 B',
        is_primary: false,
      }),
    ];

    render(<Harness defaultValue={existing} />);

    expect(screen.getAllByRole('button', { name: '移除' })).toHaveLength(2);
  });

  it('toggles primary work experience using the checkbox', async () => {
    const existing = [
      createMockExperience({ job: '工程師 A', company: '公司 A' }),
      createMockExperience({
        id: 2,
        job: '工程師 B',
        company: '公司 B',
        is_primary: false,
      }),
    ];

    render(<Harness defaultValue={existing} />);

    const checkboxes = screen.getAllByRole('checkbox');

    // Toggle primary off from index 0 directly to trigger false/onChange branch
    fireEvent.click(checkboxes[0]);
    await waitFor(() => {
      expect(checkboxes[0]).not.toBeChecked();
    });

    // Toggle primary to index 1 (Engineer B)
    fireEvent.click(checkboxes[1]);
    await waitFor(() => {
      expect(checkboxes[1]).toBeChecked();
      expect(checkboxes[0]).not.toBeChecked();
    });
  });

  // #1007 QA: one ring, no white offset gap, visible on both states; the
  // checked box is filled with brand-500, so its ring is brand-700.
  it('gives the 設為頁面顯示的職稱 checkbox a single focus ring that shows when checked too', () => {
    render(<Harness defaultValue={[createMockExperience()]} />);
    const checkbox = screen.getByRole('checkbox', {
      name: '設為頁面顯示的職稱',
    });
    expect(checkbox).toHaveClass(
      'focus-visible:ring-2',
      'focus-visible:ring-offset-0',
      // brand-700 in both states via the shared Checkbox (#1010).
      FOCUS_RING_STRONG_COLOR_CLASSES
    );
    expect(checkbox).not.toHaveClass('focus-visible:ring-offset-2');
    // No duplicated checked-only override left on the call site.
    expect(checkbox).not.toHaveClass(
      'data-[state=checked]:focus-visible:ring-brand-700'
    );
  });

  it('after removing a card, focuses the previous card’s 調整順序 button', async () => {
    render(
      <Harness
        isMentor={false}
        defaultValue={[
          createMockExperience({ id: 1, job: '工程師 A' }),
          createMockExperience({ id: 2, job: '工程師 B', is_primary: false }),
          createMockExperience({ id: 3, job: '工程師 C', is_primary: false }),
        ]}
      />
    );
    fireEvent.click(screen.getAllByRole('button', { name: '移除' })[2]);
    fireEvent.click(screen.getByRole('button', { name: '確認' }));

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: '調整第 2 筆工作經驗順序' })
      );
    });
  });

  it('after removing the first card (or leaving one), focuses 新增工作經驗', async () => {
    render(
      <Harness
        isMentor={false}
        defaultValue={[
          createMockExperience({ id: 1, job: '工程師 A' }),
          createMockExperience({ id: 2, job: '工程師 B', is_primary: false }),
        ]}
      />
    );
    fireEvent.click(screen.getAllByRole('button', { name: '移除' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '確認' }));

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: '新增工作經驗' })
      );
    });
  });
  it('can reorder items up and down via 調整順序 menu', async () => {
    const existing = [
      createMockExperience({ job: '工程師 A', company: '公司 A' }),
      createMockExperience({
        id: 2,
        job: '工程師 B',
        company: '公司 B',
        is_primary: false,
      }),
    ];

    render(<Harness defaultValue={existing} />);

    expect(screen.getByText('第 1 筆／共 2 筆')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: '調整第 1 筆工作經驗順序' })
    );
    expect(screen.getByRole('button', { name: '移到最前' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '移到上一筆' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '移到下一筆' }));

    await waitFor(() => {
      expect(screen.getAllByLabelText('職稱')[0]).toHaveValue('工程師 B');
    });

    fireEvent.click(
      screen.getByRole('button', { name: '調整第 2 筆工作經驗順序' })
    );
    fireEvent.click(screen.getByRole('button', { name: '移到上一筆' }));

    await waitFor(() => {
      expect(screen.getAllByLabelText('職稱')[0]).toHaveValue('工程師 A');
    });
  });

  it('deletes a non-primary experience directly without primary reassign', async () => {
    const existing = [
      createMockExperience({ job: '工程師 A', company: '公司 A' }),
      createMockExperience({
        id: 2,
        job: '工程師 B',
        company: '公司 B',
        is_primary: false,
      }),
    ];

    render(<Harness defaultValue={existing} />);

    // Click "移除" on the second experience (index 1) which is not primary
    const removeButtons = screen.getAllByRole('button', { name: '移除' });
    fireEvent.click(removeButtons[1]);

    const confirmButton = screen.getByRole('button', { name: '確認' });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      // Only Engineer A should remain
      expect(screen.getByLabelText('職稱')).toHaveValue('工程師 A');
    });
  });
});

describe('JobExperienceSection field error spacing (#1007 review)', () => {
  function ErrorHarness() {
    const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
      defaultValues: {
        ...defaultValues,
        is_mentor: false,
        work_experiences: [createMockExperience()],
      },
    });
    useEffect(() => {
      form.setError('work_experiences.0.job', { message: '職稱錯誤' });
      form.setError('work_experiences.0.job_period_start', {
        message: '開始年份錯誤',
      });
      form.setError('work_experiences.0.industry', { message: '產業錯誤' });
    }, [form]);
    return (
      <Form {...form}>
        <form>
          <JobExperienceSection
            industries={[{ subject: '科技業', subject_group: 'TECH' }]}
            locations={[{ value: 'TWN', text: '台灣' }]}
            form={form}
            isMentor={false}
          />
        </form>
      </Form>
    );
  }

  it('puts every error 8px under its control, including SelectField (產業)', async () => {
    render(<ErrorHarness />);
    const grid = screen.getByTestId('work-experience-fields');

    for (const text of ['職稱錯誤', '開始年份錯誤', '產業錯誤']) {
      const message = await screen.findByText(text);
      const item = Array.from(grid.children).find((child) =>
        child.contains(message)
      ) as HTMLElement;
      // Every grid item is a gap-2 flex column...
      expect(item).toHaveClass('flex', 'flex-col', 'gap-2');
      // ...and when the message sits in a nested FormItem (SelectField) it
      // follows the select trigger in that item's own gap-2 flex column, with
      // no extra margin of its own.
      if (message.parentElement !== item) {
        expect(message.parentElement).toHaveClass(
          'flex',
          'flex-col',
          'gap-2',
          'space-y-0'
        );
        expect(message).not.toHaveClass('mt-2');
        expect(item.className).not.toContain('combobox');
        const trigger =
          message.parentElement?.querySelector('[role="combobox"]');
        expect(trigger).not.toBeNull();
        expect(
          trigger!.compareDocumentPosition(message) &
            Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        expect(message.tagName).toBe('P');
      }
    }
  });
});

describe('JobExperienceSection analytics (#1055)', () => {
  it('tags the remove button and the confirm dialog actions', () => {
    render(
      <Harness defaultValue={[createMockExperience()]} isMentor={false} />
    );

    const remove = screen.getByRole('button', { name: '移除' });
    expect(remove).toHaveAttribute(
      'data-analytics-click',
      'profile_edit_remove_job'
    );
    expect(remove).toHaveAttribute(
      'data-analytics-location',
      'job_experience_section'
    );
    expect(remove).toHaveAttribute('data-analytics-feature', 'profile');

    fireEvent.click(remove);
    const confirm = screen.getByRole('button', { name: '確認' });
    const cancel = screen.getByRole('button', { name: '取消' });
    expect(confirm).toHaveAttribute(
      'data-analytics-click',
      'profile_edit_remove_confirm'
    );
    expect(confirm).toHaveAttribute(
      'data-analytics-location',
      'profile_edit_confirm_dialog'
    );
    expect(confirm).toHaveAttribute('data-analytics-feature', 'profile');
    expect(cancel).toHaveAttribute(
      'data-analytics-click',
      'profile_edit_remove_cancel'
    );
    expect(cancel).toHaveAttribute(
      'data-analytics-location',
      'profile_edit_confirm_dialog'
    );
    expect(cancel).toHaveAttribute('data-analytics-feature', 'profile');
  });

  it('tags the remove flow as onboarding inside the mentor wizard', () => {
    render(
      <Harness
        defaultValue={[createMockExperience()]}
        isMentor={false}
        analyticsFeature="onboarding"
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
