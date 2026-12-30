import { zodResolver } from '@hookform/resolvers/zod';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import React from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/analytics', () => ({
  trackButtonClick: vi.fn(),
  trackEvent: vi.fn(),
  trackFormValidationFailed: vi.fn(),
}));
vi.mock('@/components/profile/edit/AvatarSection', () => ({
  AvatarSection: ({ id, variant }: { id?: string; variant?: string }) => (
    <div id={id} data-variant={variant} data-testid="avatar-section" />
  ),
}));
vi.mock('@/components/profile/edit/Fields', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/profile/edit/Fields')>();
  return {
    ...actual,
    SelectField: ({ name }: { name: string }) => (
      <div data-testid={`select-${name}`} />
    ),
  };
});

import {
  trackButtonClick,
  trackEvent,
  trackFormValidationFailed,
} from '@/lib/analytics';
import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';

import { MenteeOnboardingWizard } from './MenteeOnboardingWizard';

const POSITIONS: Category[] = [
  {
    key: 'software',
    label: '軟體開發',
    options: [
      { value: 'fe', label: '前端工程師' },
      { value: 'be', label: '後端工程師' },
    ],
  },
];

const completeValues: Partial<ProfileFormValues> = {
  name: '陳大明',
  location: 'TWN',
  years_of_experience: 'ONE_TO_THREE',
  want_position: ['fe'],
  want_skill: ['react'],
  want_topic: ['resume'],
};

interface HarnessProps {
  values?: Partial<ProfileFormValues>;
  initialStepIndex?: number;
  onSubmit?: (form: UseFormReturn<ProfileFormValues>) => unknown;
  onStepViewed?: (step: number) => void;
  formRef?: { current: UseFormReturn<ProfileFormValues> | null };
}

function Harness({
  values,
  initialStepIndex,
  onSubmit = vi.fn(),
  onStepViewed,
  formRef,
}: HarnessProps) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: { ...onboardingDefaultValues, name: '', ...values },
  });
  if (formRef) formRef.current = form;
  return (
    <MenteeOnboardingWizard
      form={form}
      locationOptions={[{ value: 'TWN', label: '台灣' }]}
      industries={[{ subject_group: 'TECH', subject: '科技業' }]}
      wantPositionCategories={POSITIONS}
      wantSkillCategories={POSITIONS}
      wantTopicCategories={POSITIONS}
      onAvatarFileChange={vi.fn()}
      onSelectPresetAvatar={vi.fn()}
      isSubmitting={false}
      onSubmit={async () => {
        await onSubmit(form);
      }}
      initialStepIndex={initialStepIndex}
      onStepViewed={onStepViewed}
    />
  );
}

const heading = (name: string) =>
  screen.findByRole('heading', { level: 2, name });

/** Step 3 asks a question instead of repeating the step name (#1021). */
const POSITIONS_HEADING = '你想探索什麼職位？';

describe('MenteeOnboardingWizard (#993)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('starts on 個人資料 with avatar and a required name, without 上一步', async () => {
    render(<Harness />);
    expect(await heading('個人資料')).toBeInTheDocument();
    expect(screen.getByTestId('avatar-section')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('請輸入姓名')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      '第 1 步，共 4 步：個人資料'
    );
    expect(
      screen.queryByRole('button', { name: '上一步' })
    ).not.toBeInTheDocument();
  });

  it('shows the prototype progress bar (#1015): four named steps, a step icon and a compact caption', async () => {
    render(<Harness />);
    await heading('個人資料');
    const names = ['個人資料', '職涯背景', '探索職位', '交流偏好'];
    const stepper = screen.getByTestId('step-stepper');
    for (const name of names) {
      expect(within(stepper).getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '頭像與姓名'
    );
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '1 / 4'
    );
    expect(
      screen
        .getByTestId('step-stepper-profile')
        .querySelector('[data-testid="step-stepper-number"] svg')
    ).not.toBeNull();
  });

  it('uses the onboarding avatar picker on 個人資料 (#1015)', async () => {
    render(<Harness />);
    await heading('個人資料');
    expect(screen.getByTestId('avatar-section')).toHaveAttribute(
      'data-variant',
      'onboarding'
    );
  });
  it('reports 下一步 as onboarding_step_next_click for mentee_onboarding (X-Tracker #1032)', async () => {
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(trackButtonClick).toHaveBeenCalledWith({
      buttonId: 'onboarding_step_next_click',
      feature: 'onboarding',
      location: 'onboarding',
      metadata: { step: 1, form_id: 'mentee_onboarding' },
    });
  });

  it('blocks 下一步 until a name is entered, then moves to 職涯背景 without a greeting (#1060)', async () => {
    const onStepViewed = vi.fn();
    render(<Harness onStepViewed={onStepViewed} />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請填寫 1–20 字的姓名')).toBeInTheDocument();
    expect(trackFormValidationFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'onboarding',
        formId: 'mentee_onboarding',
        step: 1,
        invalidKeys: ['name'],
      })
    );

    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: '陳大明' },
    });
    await waitFor(() =>
      expect(screen.queryByText('請填寫 1–20 字的姓名')).not.toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await heading('職涯背景')).toBeInTheDocument();
    expect(screen.queryByText(/^Hi/)).not.toBeInTheDocument();
    expect(onStepViewed).toHaveBeenLastCalledWith(2);
  });

  it('keeps the current required rules on 職涯背景 (地區 and 工作年資)', async () => {
    render(
      <Harness
        initialStepIndex={1}
        values={{ name: '陳大明', location: '', years_of_experience: '' }}
      />
    );
    expect(await heading('職涯背景')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    // Selects are mocked here, so assert on the reported invalid fields.
    await waitFor(() =>
      expect(trackFormValidationFailed).toHaveBeenCalledWith(
        expect.objectContaining({
          step: 2,
          invalidKeys: ['location', 'years_of_experience'],
        })
      )
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '職涯背景'
    );
    // 產業 stays optional (not in invalidKeys above), without a 選填 badge (#1008).
    expect(screen.queryByText('選填')).not.toBeInTheDocument();
  });

  it('asks for a position on 探索職位 and for skills/topics on 交流偏好', async () => {
    render(
      <Harness
        initialStepIndex={2}
        values={{
          ...completeValues,
          want_position: [],
          want_skill: [],
          want_topic: [],
        }}
      />
    );
    expect(await heading(POSITIONS_HEADING)).toBeInTheDocument();
    expect(screen.queryByText('想加強的技能')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請至少選擇一個職位')).toBeInTheDocument();
  });

  it('shows the prototype heading on 探索職位: left-aligned question, inline count, no 「可複選」 (#1008), red * and no greeting (#1021)', async () => {
    render(
      <Harness
        initialStepIndex={2}
        values={{ ...completeValues, want_position: [] }}
      />
    );
    const title = await heading(POSITIONS_HEADING);
    // Not centered, no 「Hi 名字」 above it, and weight 500 instead of bold.
    expect(title).not.toHaveClass('text-center');
    expect(title).toHaveClass('font-medium');
    expect(screen.queryByText('Hi 陳大明')).not.toBeInTheDocument();
    // The count follows the title on the same row, outside the <h2>.
    const count = screen.getByText('已選 0 / 10');
    expect(title).not.toContainElement(count);
    expect(count.parentElement).toBe(title.parentElement);
    // 14px #474D57 count, as on the Design Hub (#1067).
    expect(count).toHaveClass('text-sm', 'leading-5', 'text-text-secondary');
    expect(screen.queryByText('可複選')).not.toBeInTheDocument();
    // The old section label is gone, but the red * stays (aria-hidden).
    expect(screen.queryByText('有興趣多了解的職位')).not.toBeInTheDocument();
    const star = title.querySelector('span[aria-hidden="true"]');
    expect(star).toHaveTextContent('*');
    expect(star).toHaveClass('text-status-error-default');
    // The star is not part of the heading's accessible name.
    expect(title).toHaveAccessibleName(POSITIONS_HEADING);
    // The checkbox group is named by the heading.
    expect(
      screen.getByRole('group', { name: POSITIONS_HEADING })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: '前端工程師' }));
    expect(await screen.findByText('已選 1 / 10')).toBeInTheDocument();
  });

  it('lists positions on 探索職位 as grouped checkboxes, with no 新增職位 popover (#1014)', async () => {
    render(
      <Harness
        initialStepIndex={2}
        values={{ ...completeValues, want_position: [] }}
      />
    );
    expect(await heading(POSITIONS_HEADING)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '新增職位' })
    ).not.toBeInTheDocument();
    const group = screen.getByRole('group', { name: '軟體開發' });
    expect(group).toBeInTheDocument();
    expect(screen.getByText('已選 0 / 10')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: '前端工程師' }));
    expect(await screen.findByText('已選 1 / 10')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '前端工程師' })).toBeChecked();
    // 上一步 / 下一步 stay outside the scrollable list.
    const list = screen.getByTestId('inline-category-checklist');
    expect(list).not.toContainElement(
      screen.getByRole('button', { name: '下一步' })
    );
    // The list has no height cap of its own (#1020): the whole step scrolls
    // inside the card, so 上一步 / 下一步 stay at the card bottom.
    expect(list.className).not.toContain('max-h-');
    expect(list.className).not.toContain('var(--header-height)');
    // Not a scroller of its own either: a list that cannot scroll but has
    // overscroll-contain swallows the mouse wheel instead of passing it to
    // the card's scrolling content area.
    expect(list).toHaveClass('overflow-visible', 'overscroll-auto');
    expect(list).not.toHaveClass('overflow-y-auto');
    expect(list).not.toHaveClass('overscroll-contain');
    expect(screen.getByTestId('step-form-scroll')).toContainElement(list);
  });

  it('clears the 探索職位 error once a position is checked and moves on to 交流偏好 (#1014)', async () => {
    const formRef: { current: UseFormReturn<ProfileFormValues> | null } = {
      current: null,
    };
    render(
      <Harness
        initialStepIndex={2}
        values={{ ...completeValues, want_position: [] }}
        formRef={formRef}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請至少選擇一個職位')).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    for (const box of screen.getAllByRole('checkbox')) {
      expect(box).toHaveAttribute('aria-invalid', 'true');
      expect(box).toHaveAttribute('aria-describedby', alert.id);
    }
    // The step controller moves focus to the first position checkbox.
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: '前端工程師' })).toHaveFocus()
    );

    fireEvent.click(screen.getByRole('checkbox', { name: '後端工程師' }));
    await waitFor(() =>
      expect(screen.queryByText('請至少選擇一個職位')).not.toBeInTheDocument()
    );
    expect(formRef.current?.getValues('want_position')).toEqual(['be']);

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await heading('交流偏好')).toBeInTheDocument();
    // Step 4 has the 「＋新增」 buttons that open the dialog pickers.
    expect(screen.getByRole('button', { name: '新增技能' })).toBeVisible();
    expect(
      screen.queryByTestId('inline-category-checklist')
    ).not.toBeInTheDocument();
  });

  it('shows skills and topics on 交流偏好 without per-position tabs (#1000)', async () => {
    render(<Harness initialStepIndex={3} values={completeValues} />);
    expect(await heading('交流偏好')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('想加強的技能')).toBeInTheDocument();
    expect(screen.getByText('想了解的主題')).toBeInTheDocument();
    expect(screen.queryByText('有興趣多了解的職位')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '完成建立' })
    ).toBeInTheDocument();
  });

  it('blocks 完成建立 with visible skill and topic errors, and clears the skill error once one is picked', async () => {
    const onSubmit = vi.fn();
    render(
      <Harness
        initialStepIndex={3}
        values={{ ...completeValues, want_skill: [], want_topic: [] }}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));

    const alerts = await screen.findAllByRole('alert');
    // One message inside each field, and no combined one (#1069).
    expect(alerts).toHaveLength(2);
    const skill = document.getElementById('want_skill') as HTMLElement;
    const topic = document.getElementById('want_topic') as HTMLElement;
    expect(within(skill).getByRole('alert')).toHaveTextContent(
      '請至少選擇一項技能'
    );
    expect(within(topic).getByRole('alert')).toHaveTextContent(
      '請至少選擇一項主題'
    );
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    // The dialog opens with every group expanded.
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('checkbox', {
        name: /前端工程師/,
      })
    );

    await waitFor(() =>
      expect(screen.queryByText('請至少選擇一項技能')).not.toBeInTheDocument()
    );
    expect(screen.getByText('請至少選擇一項主題')).toBeInTheDocument();
  });

  it('lets the learner pick skills and topics even without a position (#1000)', async () => {
    render(
      <Harness
        initialStepIndex={3}
        values={{
          ...completeValues,
          want_position: [],
          want_skill: [],
          want_topic: [],
        }}
      />
    );
    expect(await heading('交流偏好')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增技能' })).toBeVisible();
    expect(screen.getByRole('button', { name: '新增主題' })).toBeVisible();
    expect(screen.queryByText(/請先回到上一步/)).not.toBeInTheDocument();
  });

  it('submits through the existing handler once when every step is valid', async () => {
    const onSubmit = vi.fn();
    render(
      <Harness
        initialStepIndex={3}
        values={completeValues}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('jumps back to the step with an error instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(
      <Harness
        initialStepIndex={3}
        values={{ ...completeValues, location: '' }}
        onSubmit={onSubmit}
      />
    );
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
    });
    expect(await heading('職涯背景')).toBeInTheDocument();
    expect(trackFormValidationFailed).toHaveBeenCalledWith(
      expect.objectContaining({ step: 2, invalidKeys: ['location'] })
    );
    // Focus lands on the invalid 地區 combobox, not on the step title (#1003).
    const location = screen.getByRole('combobox');
    await waitFor(() => expect(location).toHaveFocus());
    await waitFor(() =>
      expect(location).toHaveAttribute('aria-invalid', 'true')
    );
    expect(screen.getByRole('heading', { level: 2 })).not.toHaveFocus();
    // The jumped-back step shows the field error it was sent back for.
    expect(screen.getByText('請選擇地區')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('returns to 個人資料 when the save reports an avatar upload error', async () => {
    const onSubmit = vi.fn((form: UseFormReturn<ProfileFormValues>) => {
      form.setError('avatarFile', {
        type: 'manual',
        message: '頭像上傳失敗，請重新選擇照片',
      });
    });
    render(
      <Harness
        initialStepIndex={3}
        values={completeValues}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(await heading('個人資料')).toBeInTheDocument();
  });

  it('reports every page view (1-based) to onStepViewed; de-duplication lives in useOnboardingForm', async () => {
    const onStepViewed = vi.fn();
    render(
      <Harness
        initialStepIndex={0}
        values={completeValues}
        onStepViewed={onStepViewed}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await heading('職涯背景')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await heading('個人資料')).toBeInTheDocument();

    expect(onStepViewed.mock.calls.map(([step]) => step)).toEqual([1, 2, 1]);
    // The wizard no longer sends analytics itself.
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it.each([
    { index: 0, title: '個人資料' },
    { index: 1, title: '職涯背景' },
    { index: 2, title: POSITIONS_HEADING },
    { index: 3, title: '交流偏好' },
  ])(
    'left-aligns the title of $title with no greeting (#1060)',
    async ({ index, title }) => {
      render(<Harness initialStepIndex={index} values={completeValues} />);
      const el = await heading(title);
      expect(el).toHaveAttribute('data-step-heading');
      expect(el).not.toHaveClass('text-center');
      expect(screen.queryByText(/^Hi/)).not.toBeInTheDocument();
    }
  );

  it('puts the red * before the label on the first two steps, like the prototype (#1060)', async () => {
    const { unmount } = render(<Harness />);
    await heading('個人資料');
    expect(screen.getByText('姓名').firstElementChild).toHaveTextContent('*');
    expect(screen.getByText('姓名').textContent).toBe('* 姓名');
    unmount();

    render(<Harness initialStepIndex={1} values={completeValues} />);
    await heading('職涯背景');
    expect(screen.getByText('地區').textContent).toBe('* 地區');
    expect(screen.getByText('工作年資').textContent).toBe('* 工作年資');
  });

  it('allows several positions and keeps skills/topics when positions change across steps (#1000)', async () => {
    const formRef: { current: UseFormReturn<ProfileFormValues> | null } = {
      current: null,
    };
    render(
      <Harness
        initialStepIndex={3}
        values={{
          ...completeValues,
          want_skill: ['fe'],
          want_topic: ['fe'],
        }}
        formRef={formRef}
      />
    );
    expect(await heading('交流偏好')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await heading(POSITIONS_HEADING)).toBeInTheDocument();

    // Add 後端工程師 next to 前端工程師, then drop 前端工程師 (on-page
    // checkboxes since #1014).
    fireEvent.click(screen.getByRole('checkbox', { name: /後端工程師/ }));
    await waitFor(() =>
      expect(formRef.current?.getValues('want_position')).toEqual(['fe', 'be'])
    );
    fireEvent.click(screen.getByRole('checkbox', { name: /前端工程師/ }));

    expect(formRef.current?.getValues('want_position')).toEqual(['be']);
    expect(formRef.current?.getValues('want_skill')).toEqual(['fe']);
    expect(formRef.current?.getValues('want_topic')).toEqual(['fe']);

    // Wait out STEP_SETTLE_MS after 上一步 so 下一步 is not read as a double click.
    await new Promise((resolve) => setTimeout(resolve, 400));
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await heading('交流偏好')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });
  it('上一步 keeps what was entered', async () => {
    render(<Harness initialStepIndex={1} values={{ name: '陳大明' }} />);
    expect(await heading('職涯背景')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await heading('個人資料')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('陳大明');
  });

  describe('交流偏好 (#1021)', () => {
    it('has a left-aligned title without a greeting, and the two fields stacked at every width (#1069)', async () => {
      render(<Harness initialStepIndex={3} values={completeValues} />);
      const title = await heading('交流偏好');
      expect(title).not.toHaveClass('text-center');
      expect(screen.queryByText('Hi 陳大明')).not.toBeInTheDocument();

      const panel = screen.getByTestId('mentee-preference-panel');
      expect(panel).toHaveClass('flex', 'flex-col');
      // Design Hub: 28px between the fields on phones, 32px from sm, 12px on
      // short screens.
      expect(panel).toHaveClass(
        'gap-7',
        'sm:gap-8',
        '[@media(max-height:680px)]:gap-3'
      );
      expect(panel.className).not.toMatch(/grid/);
      expect(panel.children).toHaveLength(2);
      expect(
        within(panel.children[0] as HTMLElement).getByText('想加強的技能')
      ).toBeInTheDocument();
      expect(
        within(panel.children[1] as HTMLElement).getByText('想了解的主題')
      ).toBeInTheDocument();
    });

    it('puts the red * and the count right after each label, not beside the button', async () => {
      render(
        <Harness
          initialStepIndex={3}
          values={{ ...completeValues, want_skill: ['fe', 'be'] }}
        />
      );
      await heading('交流偏好');
      const skillLabel = screen.getByText('想加強的技能');
      // The * comes before the label, same as the mentor step (#1069).
      expect(skillLabel.textContent).toMatch(/^\*\s*想加強的技能$/);
      expect(screen.getByText('想了解的主題').textContent).toMatch(
        /^\*\s*想了解的主題$/
      );
      const skillCount = screen.getByText('已選 2 / 10');
      // 16px label, 14px #474D57 count, as on the Design Hub (#1067).
      expect(skillLabel).toHaveClass('text-base', 'leading-6', 'font-medium');
      expect(skillCount).toHaveClass(
        'text-sm',
        'leading-5',
        'text-text-secondary'
      );
      // Same row as the label, in the label row above the picker.
      expect(skillCount.parentElement).toBe(skillLabel.parentElement);
      expect(
        skillLabel.querySelector('[aria-hidden="true"]')
      ).toHaveTextContent('*');
      const addSkill = screen.getByRole('button', { name: '新增技能' });
      expect(addSkill.parentElement).not.toContainElement(skillCount);
      const topicLabel = screen.getByText('想了解的主題');
      expect(
        topicLabel.querySelector('[aria-hidden="true"]')
      ).toHaveTextContent('*');
      expect(screen.getByText('已選 1 / 10')).toBeInTheDocument();
    });

    it('opens a centered dialog titled 選擇技能 with a live count, search, expanded groups, 完成 and ×', async () => {
      const formRef: { current: UseFormReturn<ProfileFormValues> | null } = {
        current: null,
      };
      render(
        <Harness
          initialStepIndex={3}
          values={{ ...completeValues, want_skill: [] }}
          formRef={formRef}
        />
      );
      fireEvent.click(await screen.findByRole('button', { name: '新增技能' }));
      const dialog = await screen.findByRole('dialog');
      expect(
        within(dialog).getByRole('heading', { name: /選擇技能/ })
      ).toBeInTheDocument();
      expect(within(dialog).getByText('已選 0 / 10')).toBeInTheDocument();
      expect(
        within(dialog).getByPlaceholderText('搜尋技能')
      ).toBeInTheDocument();
      // Groups are expanded with a per-group count.
      expect(
        within(dialog).getByRole('button', { name: /軟體開發/, expanded: true })
      ).toHaveTextContent('0 / 2');
      expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2);
      expect(
        within(dialog).getByRole('button', { name: '完成' })
      ).toBeInTheDocument();
      expect(
        within(dialog).getByRole('button', { name: '關閉' })
      ).toBeInTheDocument();

      // Selections apply live: the field behind the dialog already has it.
      fireEvent.click(within(dialog).getByRole('checkbox', { name: /前端/ }));
      expect(formRef.current?.getValues('want_skill')).toEqual(['fe']);
      expect(within(dialog).getByText('已選 1 / 10')).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: '完成' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(formRef.current?.getValues('want_skill')).toEqual(['fe']);
      // Focus goes back to the button that opened it.
      expect(screen.getByRole('button', { name: '新增技能' })).toHaveFocus();
    });

    it('opens the topic dialog as 選擇主題 and closes with × and with Esc, keeping the picks', async () => {
      const formRef: { current: UseFormReturn<ProfileFormValues> | null } = {
        current: null,
      };
      render(
        <Harness
          initialStepIndex={3}
          values={{ ...completeValues, want_skill: [], want_topic: [] }}
          formRef={formRef}
        />
      );
      fireEvent.click(await screen.findByRole('button', { name: '新增主題' }));
      let dialog = await screen.findByRole('dialog');
      expect(
        within(dialog).getByRole('heading', { name: /選擇主題/ })
      ).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('checkbox', { name: /後端/ }));
      fireEvent.click(within(dialog).getByRole('button', { name: '關閉' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(formRef.current?.getValues('want_topic')).toEqual(['be']);

      fireEvent.click(screen.getByRole('button', { name: '新增主題' }));
      dialog = await screen.findByRole('dialog');
      fireEvent.keyDown(dialog, { key: 'Escape' });
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(formRef.current?.getValues('want_topic')).toEqual(['be']);
      // The chip shows under the label.
      expect(screen.getByText('後端工程師')).toBeInTheDocument();
      expect(screen.getByText('已選 1 / 10')).toBeInTheDocument();
    });

    it('still reports the required error for an empty skill or topic list', async () => {
      render(
        <Harness
          initialStepIndex={3}
          values={{ ...completeValues, want_skill: [], want_topic: [] }}
        />
      );
      fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
      expect(await screen.findByText('請至少選擇一項技能')).toBeInTheDocument();
      expect(screen.getByText('請至少選擇一項主題')).toBeInTheDocument();
    });
  });
});
