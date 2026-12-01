import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { Form } from '@/components/ui/form';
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
}: {
  defaultValue?: JobExperience[];
  isMentor?: boolean;
  validateOnMount?: boolean;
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
        />
      </form>
    </Form>
  );
}

describe('JobExperienceSection', () => {
  it('renders the "工作經驗" title', () => {
    render(<Harness />);
    expect(screen.getByText('工作經驗')).toBeInTheDocument();
  });

  it('renders correctly for mentee (isMentor = false)', () => {
    render(<Harness isMentor={false} />);
    expect(screen.getByText('工作經驗')).toBeInTheDocument();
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
      expect(control).toHaveClass('min-h-[44px]', 'rounded-lg');
    }
    expect(screen.getByLabelText('描述')).toHaveClass(
      'rounded-lg',
      'px-3.5',
      'py-3',
      'sm:min-h-40'
    );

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
