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

import { trackEvent, trackFormValidationFailed } from '@/lib/analytics';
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
  it('blocks 下一步 until a name is entered, then greets the member on 職涯背景', async () => {
    const onStepViewed = vi.fn();
    render(<Harness onStepViewed={onStepViewed} />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請輸入姓名')).toBeInTheDocument();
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
      expect(screen.queryByText('請輸入姓名')).not.toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await heading('職涯背景')).toBeInTheDocument();
    expect(screen.getByText('Hi 陳大明')).toBeInTheDocument();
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
    // 產業 stays optional.
    expect(screen.getByText('選填')).toBeInTheDocument();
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
    expect(await heading('探索職位')).toBeInTheDocument();
    expect(screen.getByText('有興趣多了解的職位')).toBeInTheDocument();
    expect(screen.queryByText('想加強的技能')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請至少選擇一個職位')).toBeInTheDocument();
  });

  it('lists positions on 探索職位 as grouped checkboxes, with no 新增職位 popover (#1014)', async () => {
    render(
      <Harness
        initialStepIndex={2}
        values={{ ...completeValues, want_position: [] }}
      />
    );
    expect(await heading('探索職位')).toBeInTheDocument();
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
    // Step 4 keeps the 「＋新增」 pickers.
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
    expect(alerts.map((el) => el.textContent)).toEqual(
      expect.arrayContaining(['請至少選擇一個技能', '請至少選擇一個主題'])
    );
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '新增技能' }));
    fireEvent.click(screen.getByRole('button', { name: /軟體開發/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /前端工程師/ }));

    await waitFor(() =>
      expect(screen.queryByText('請至少選擇一個技能')).not.toBeInTheDocument()
    );
    expect(screen.getByText('請至少選擇一個主題')).toBeInTheDocument();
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
  it('does not render an empty greeting for a whitespace-only name', async () => {
    const { container } = render(
      <Harness initialStepIndex={1} values={{ name: '   ' }} />
    );
    expect(await heading('職涯背景')).toBeInTheDocument();
    expect(container.textContent).not.toContain('Hi');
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
    expect(await heading('探索職位')).toBeInTheDocument();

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
});
