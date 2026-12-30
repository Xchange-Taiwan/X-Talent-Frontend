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

// AvatarFieldError stays real: the wizard renders the avatar error itself.
vi.mock('@/components/profile/edit/AvatarSection', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/components/profile/edit/AvatarSection')
  >()),
  AvatarSection: ({
    id,
    variant,
    inlineError = true,
  }: {
    id?: string;
    variant?: string;
    inlineError?: boolean;
  }) => (
    <div
      id={id}
      data-variant={variant}
      data-inline-error={String(inlineError)}
      data-testid="avatar-section"
    />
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
    ComboboxField: ({ name, title }: { name: string; title?: string }) => (
      <div data-testid={`combobox-${name}`} data-title={title} />
    ),
  };
});
vi.mock('@/components/profile/edit/JobExperienceSection', () => ({
  JobExperienceSection: ({
    analyticsFeature,
  }: {
    analyticsFeature?: string;
  }) => (
    <div
      data-testid="job-experience-section"
      data-analytics-feature-prop={analyticsFeature}
    />
  ),
}));
vi.mock('@/components/profile/edit/educationSection/educationSection', () => ({
  EducationSection: ({ analyticsFeature }: { analyticsFeature?: string }) => (
    <div
      data-testid="education-section"
      data-analytics-feature-prop={analyticsFeature}
    />
  ),
}));
vi.mock('@/components/profile/edit/LinkSection', () => ({
  LinksSection: ({
    excludePlatforms,
  }: {
    excludePlatforms?: readonly string[];
  }) => (
    <div
      data-testid="links-section"
      data-exclude={(excludePlatforms ?? []).join(',')}
    />
  ),
}));

import {
  trackButtonClick,
  trackEvent,
  trackFormValidationFailed,
} from '@/lib/analytics';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { MentorOnboardingWizard } from './MentorOnboardingWizard';

const completeMentorValues: ProfileFormValues = {
  ...defaultValues,
  is_mentor: true,
  name: 'Jack',
  avatar: 'https://example.com/real-photo.jpg',
  agreed_guidelines: true,
  location: 'TWN',
  years_of_experience: 'THREE_TO_FIVE',
  industry: 'software',
  about: '十年前端經驗，想協助轉職工程師。',
  have_topic: ['resume_review'],
  have_skill: ['react'],
  work_experiences: [
    {
      id: 1,
      job: 'Software Developer',
      company: 'Scotiabank',
      job_period_start: '2022',
      job_period_end: 'now',
      industry: 'software',
      job_location: 'CAN',
      description: 'Frontend',
      is_primary: true,
    },
  ],
  educations: [
    {
      id: 1,
      subject: '醫學工程',
      school: '中原大學',
      education_period_start: '2012',
      education_period_end: '2016',
    },
  ],
  links: {
    ...defaultValues.links,
    linkedin: 'https://www.linkedin.com/in/jack',
  },
};

interface HarnessProps {
  values?: Partial<ProfileFormValues>;
  initialStepIndex?: number;
  onSubmit?: (form: UseFormReturn<ProfileFormValues>) => unknown;
  onExit?: () => void;
}

function Harness({
  values,
  initialStepIndex,
  onSubmit = vi.fn(),
  onExit = vi.fn(),
}: HarnessProps) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true, true)),
    defaultValues: { ...defaultValues, is_mentor: true, ...values },
  });
  const submit = () => onSubmit(form);
  return (
    <MentorOnboardingWizard
      form={form}
      locationOptions={[]}
      locations={[]}
      industries={[]}
      haveTopicCategories={[]}
      haveSkillCategories={[]}
      isSaving={false}
      onAvatarFileChange={vi.fn()}
      onSubmit={submit}
      onExit={onExit}
      initialStepIndex={initialStepIndex}
    />
  );
}

const heading = (name: string) =>
  screen.findByRole('heading', { level: 2, name });

describe('MentorOnboardingWizard (#992)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('uses the prototype phone buttons (#1020): 48px / 16px on a narrow card, 44px / 14px once the card is 48rem wide', async () => {
    render(<Harness />);
    await heading('歡迎註冊成為導師');

    const next = screen.getByRole('button', { name: '下一步' });
    // `@max-3xl` is the card container (< 48rem); wide cards keep 44px / 14px.
    expect(next).toHaveClass('@max-3xl:h-12', '@max-3xl:text-base');
  });

  it('starts on 歡迎註冊成為導師 with 姓名 and a required LinkedIn field', async () => {
    render(<Harness />);
    expect(await heading('歡迎註冊成為導師')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('請輸入姓名')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('https://www.linkedin.com/in/yourname')
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      '第 1 步，共 6 步：歡迎註冊成為導師'
    );
  });

  it('keeps only the Design Hub copy: no LinkedIn purpose, 關於我 count or all-optional note (#1008)', async () => {
    const step1 = render(<Harness />);
    await heading('歡迎註冊成為導師');
    expect(screen.queryByText(/方便學員認識/)).not.toBeInTheDocument();
    step1.unmount();

    const step2 = render(<Harness initialStepIndex={1} />);
    await heading('基本資料');
    expect(screen.getByPlaceholderText('請輸入自我介紹')).toBeInTheDocument();
    expect(screen.queryByText('0 字')).not.toBeInTheDocument();
    expect(screen.getByTestId('combobox-location')).toHaveAttribute(
      'data-title',
      '選擇地區'
    );
    step2.unmount();

    render(<Harness initialStepIndex={5} />);
    await heading('個人連結');
    expect(screen.queryByText(/以下皆為選填/)).not.toBeInTheDocument();
  });

  it('shows the prototype progress bar (#1015): six named steps and a compact caption', async () => {
    render(<Harness />);
    await heading('歡迎註冊成為導師');
    const stepper = screen.getByTestId('step-stepper');
    for (const name of [
      '姓名與 LinkedIn',
      '基本資料',
      '服務與專長',
      '工作經驗',
      '教育經歷',
      '個人連結',
    ]) {
      expect(within(stepper).getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '姓名與 LinkedIn'
    );
    expect(screen.getByTestId('step-progress-caption')).toHaveTextContent(
      '1 / 6'
    );
  });

  it('uses the onboarding avatar look on 基本資料 (#1015)', async () => {
    render(<Harness initialStepIndex={1} />);
    await heading('基本資料');
    expect(screen.getByTestId('avatar-section')).toHaveAttribute(
      'data-variant',
      'onboarding'
    );
  });
  it('blocks 下一步 until 姓名 and LinkedIn are valid, and reports the failed step', async () => {
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));

    expect(await screen.findByText('請輸入姓名')).toBeInTheDocument();
    expect(screen.getByText('請輸入 LinkedIn 連結')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '歡迎註冊成為導師'
    );
    expect(trackFormValidationFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        formId: 'mentor_onboarding',
        step: 1,
        invalidKeys: ['name', 'links.linkedin'],
      })
    );
  });

  it('rejects a non-LinkedIn URL on step 1', async () => {
    render(<Harness values={{ name: 'Jack' }} />);
    fireEvent.change(
      screen.getByPlaceholderText('https://www.linkedin.com/in/yourname'),
      { target: { value: 'https://example.com/jack' } }
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(
      await screen.findByText(/請輸入有效的 LinkedIn HTTPS 網址/)
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '歡迎註冊成為導師'
    );
  });

  it('moves to 基本資料 with focus on its title once step 1 is valid, and keeps values when going back', async () => {
    render(
      <Harness
        values={{
          name: 'Jack',
          links: {
            ...defaultValues.links,
            linkedin: 'https://www.linkedin.com/in/jack',
          },
        }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await heading('基本資料')).toHaveFocus();
    expect(screen.queryByText(/^Hi/)).not.toBeInTheDocument();
    // Fields of later steps were not validated while leaving step 1.
    expect(screen.queryByText('請填寫關於我')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await heading('歡迎註冊成為導師')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('Jack');

    // Each page is reported once as onboarding_step_viewed (going back does not repeat step 1)
    const stepViews = vi
      .mocked(trackEvent)
      .mock.calls.map(([event]) => event)
      .filter((event) => event.name === 'onboarding_step_viewed');
    expect(stepViews).toEqual([
      {
        name: 'onboarding_step_viewed',
        feature: 'onboarding',
        metadata: { step: 1, role: 'mentor', form_id: 'mentor_onboarding' },
      },
      {
        name: 'onboarding_step_viewed',
        feature: 'onboarding',
        metadata: { step: 2, role: 'mentor', form_id: 'mentor_onboarding' },
      },
    ]);
  });

  it('calls onExit when 上一步 is pressed on the first step', async () => {
    const onExit = vi.fn();
    render(<Harness onExit={onExit} />);
    fireEvent.click(await screen.findByRole('button', { name: '上一步' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('reports 上一步 on step 1 (leaving) as onboarding_step_prev_click for mentor_onboarding (X-Tracker #1032)', async () => {
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: '上一步' }));
    expect(trackButtonClick).toHaveBeenCalledWith({
      buttonId: 'onboarding_step_prev_click',
      feature: 'onboarding',
      location: 'onboarding',
      metadata: { step: 1, form_id: 'mentor_onboarding' },
    });
  });

  it('shows the real-photo hint and the required guidelines checkbox on 基本資料 (#961 / #969)', async () => {
    render(
      <Harness
        initialStepIndex={1}
        values={{ name: 'Jack', avatar: 'default_1' }}
      />
    );
    expect(await heading('基本資料')).toBeInTheDocument();
    const hint = screen.getByText('預覽頭像不能代替本人照片');
    expect(hint).toBeInTheDocument();
    // Prototype typography (#1015): 14px / 400 / secondary, 1.6 line height.
    expect(hint).toHaveClass(
      'text-sm',
      'font-normal',
      'text-text-secondary',
      'leading-[1.6]'
    );
    expect(hint).not.toHaveClass('text-xs', 'text-text-tertiary');
    // No fixed max width: the text column fills the space beside the avatar.
    expect(hint.className).not.toMatch(/max-w-/);
    expect(hint.parentElement).toHaveClass('min-w-0', 'flex-1');
    const title = screen.getByText('真人照片', { selector: 'p' });
    expect(title).toHaveClass('text-sm', 'font-medium', 'text-text-primary');
    expect(title).not.toHaveClass('font-bold');

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(
      await screen.findByText('請閱讀並勾選同意導師規範')
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '基本資料'
    );

    const checkbox = screen.getByRole('checkbox', {
      name: /我已閱讀並同意導師規範/,
    });
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
  });

  it('asks to confirm a Google-prefilled avatar is a real photo', async () => {
    render(
      <Harness
        initialStepIndex={1}
        values={{
          name: 'Jack',
          avatar: 'https://lh3.googleusercontent.com/a/ACg8oc=s512-c',
        }}
      />
    );
    expect(
      await screen.findByText('請確認預填頭像為本人真實照片，或點擊更換照片。')
    ).toBeInTheDocument();
  });

  it('does not ask for LinkedIn again on 個人連結', async () => {
    render(<Harness initialStepIndex={5} values={completeMentorValues} />);
    expect(await heading('個人連結')).toBeInTheDocument();
    expect(await screen.findByTestId('links-section')).toHaveAttribute(
      'data-exclude',
      'linkedin'
    );
    expect(
      screen.getByRole('button', { name: '完成建立' })
    ).toBeInTheDocument();
  });

  it('submits through the existing handler exactly once when every step is valid', async () => {
    const onSubmit = vi.fn();
    render(
      <Harness
        initialStepIndex={5}
        values={completeMentorValues}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('jumps back to the first invalid step instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(
      <Harness
        initialStepIndex={5}
        values={{ ...completeMentorValues, about: '' }}
        onSubmit={onSubmit}
      />
    );
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
    });
    expect(await heading('基本資料')).toBeInTheDocument();
    expect(await screen.findByText('請填寫關於我')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('returns to 基本資料 when the save reports an avatar upload error on step 2 (no silent failure)', async () => {
    const onSubmit = vi.fn((form: UseFormReturn<ProfileFormValues>) => {
      // Mirrors reportAvatarUploadFailure: the save attaches the error to
      // avatarFile and shows no toast.
      form.setError('avatarFile', {
        type: 'manual',
        message: '頭像上傳失敗，請重新選擇照片',
      });
    });
    render(
      <Harness
        initialStepIndex={5}
        values={completeMentorValues}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '完成建立' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(await heading('基本資料')).toBeInTheDocument();
    // A failed save is not a validation failure, so it is not tracked as one.
    expect(trackFormValidationFailed).not.toHaveBeenCalled();
  });

  it('shows a missing-avatar error as its own row under the avatar and hint, not inside the avatar column (#1015)', async () => {
    render(
      <Harness
        initialStepIndex={1}
        values={{ name: 'Jack', avatar: '', agreed_guidelines: true }}
      />
    );
    expect(await heading('基本資料')).toBeInTheDocument();
    const upload = screen.getByRole('button', { name: '上傳照片' });
    expect(upload).toHaveClass('border-brand-600', 'text-brand-700');
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    const error = await screen.findByText('請上傳本人照片');
    // 上傳照片 turns red with the error (Design Hub, #1008).
    expect(upload).toHaveClass(
      'border-status-error-default',
      'text-status-error-text'
    );
    expect(upload).not.toHaveClass('border-brand-600');
    expect(error).toHaveAttribute('role', 'alert');
    // AvatarSection no longer renders it next to the 64px avatar column.
    const avatar = screen.getByTestId('avatar-section');
    expect(avatar).toHaveAttribute('data-inline-error', 'false');
    expect(avatar).not.toContainElement(error);
    // It is not in the text column either, so the title and hint never move.
    const hint = screen.getByText('預覽頭像不能代替本人照片');
    expect(hint.parentElement).not.toContainElement(error);
    // Full-width row below the avatar + text row, in the same block.
    const row = avatar.parentElement as HTMLElement;
    expect(row).toContainElement(hint);
    expect(row.parentElement).toContainElement(error);
    expect(row.parentElement?.lastElementChild).toBe(error);
    expect(error).toHaveClass('mt-2', 'text-status-error-default');
  });

  it.each([
    { index: 0, title: '歡迎註冊成為導師' },
    { index: 1, title: '基本資料' },
    { index: 2, title: '服務與專長' },
    { index: 3, title: '工作經驗' },
    { index: 4, title: '教育經歷' },
    { index: 5, title: '個人連結' },
  ])(
    'left-aligns the title of $title with no greeting (#1021, #1060)',
    async ({ index, title }) => {
      render(
        <Harness initialStepIndex={index} values={completeMentorValues} />
      );
      const el = await heading(title);
      expect(el).toHaveAttribute('data-step-heading');
      expect(el).toHaveClass('font-medium', 'text-22', '@3xl:text-28');
      expect(el).not.toHaveClass('text-center', 'font-bold');
      expect(el).not.toHaveTextContent('*');
      expect(screen.queryByText(/^Hi/)).toBeNull();
    }
  );

  it('lays 基本資料 out like the Design Hub: 頭像, 導師規範, 地區 / 工作年資 / 產業 in one row, 關於我 (#1060)', async () => {
    render(<Harness initialStepIndex={1} values={completeMentorValues} />);
    await heading('基本資料');
    const order = [
      screen.getByTestId('avatar-section'),
      screen.getByTestId('mentor-guidelines-card'),
      screen.getByTestId('combobox-location'),
      screen.getByTestId('select-years_of_experience'),
      screen.getByTestId('select-industry'),
      screen.getByRole('textbox'),
    ];
    for (let i = 1; i < order.length; i += 1) {
      expect(
        order[i - 1].compareDocumentPosition(order[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
    // One 1 : 1 : 1.2 row on a wide card, two columns on a tablet, stacked on
    // a phone; 產業 takes one cell like the others.
    const row = document.getElementById('location')?.parentElement;
    expect(row).toHaveClass(
      'grid-cols-1',
      'md:grid-cols-2',
      '@3xl:grid-cols-[1fr_1fr_1.2fr]'
    );
    expect(document.getElementById('industry')?.parentElement).toBe(row);
    expect(document.getElementById('industry')?.className).not.toMatch(
      /col-span/
    );
  });

  it('puts the red * before every required label on 歡迎註冊成為導師 and 基本資料 (#1060)', async () => {
    const { unmount } = render(<Harness />);
    await heading('歡迎註冊成為導師');
    for (const label of ['姓名', 'LinkedIn 個人頁連結']) {
      expect(screen.getByText(label, { selector: 'p' }).textContent).toBe(
        `* ${label}`
      );
    }
    unmount();

    render(<Harness initialStepIndex={1} values={completeMentorValues} />);
    await heading('基本資料');
    for (const label of ['真人照片', '地區', '工作年資', '產業', '關於我']) {
      expect(screen.getByText(label, { selector: 'p' }).textContent).toBe(
        `* ${label}`
      );
    }
  });

  it('reports and focuses the unchecked 導師規範 before the fields under it (#1060)', async () => {
    render(
      <Harness
        initialStepIndex={1}
        values={{
          ...completeMentorValues,
          agreed_guidelines: false,
          about: '',
        }}
      />
    );
    await heading('基本資料');
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(
      await screen.findByText('請閱讀並勾選同意導師規範')
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: /我已閱讀並同意導師規範/ })
      ).toHaveFocus()
    );
    expect(trackFormValidationFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        step: 2,
        invalidKeys: ['agreed_guidelines', 'about'],
      })
    );
  });

  it('shows 已選 N / 10 after each label, the red * before it and no hint line on 服務與專長 (#1021, #1069)', async () => {
    render(
      <Harness
        initialStepIndex={2}
        values={{
          ...completeMentorValues,
          have_topic: ['a', 'b'],
          have_skill: ['x', 'y', 'z'],
        }}
      />
    );
    await heading('服務與專長');
    const topic = document.getElementById('have_topic') as HTMLElement;
    const skill = document.getElementById('have_skill') as HTMLElement;
    expect(topic).not.toBeNull();
    expect(skill).not.toBeNull();
    // Label 16px / 500, count 14px right after it (#1067).
    expect(within(topic).getByText('我能提供的服務')).toHaveClass(
      'text-base',
      'leading-6',
      'font-medium'
    );
    expect(within(topic).getByText('已選 2 / 10')).toHaveClass(
      'text-sm',
      'leading-5',
      'text-text-secondary'
    );
    expect(within(skill).getByText('專業能力')).toBeInTheDocument();
    expect(within(skill).getByText('已選 3 / 10')).toBeInTheDocument();
    // Required stays required: red * before each label (and not read aloud).
    for (const field of [topic, skill]) {
      const star = within(field).getByText('*', { exact: false });
      expect(star).toHaveClass('text-status-error-default');
      expect(star).toHaveAttribute('aria-hidden', 'true');
    }
    // No hint, suggested count or limit line under the labels (#1069).
    expect(screen.queryByText(/建議選擇|至少選擇 1 項|最多 10 項/)).toBeNull();
    expect(
      within(topic).getByRole('button', { name: '新增服務' })
    ).toBeInTheDocument();
    expect(
      within(skill).getByRole('button', { name: '新增技能' })
    ).toBeInTheDocument();
  });

  it('renders no avatar error row while the avatar is fine', async () => {
    render(
      <Harness
        initialStepIndex={1}
        values={{ name: 'Jack', avatar: 'default_1' }}
      />
    );
    expect(await heading('基本資料')).toBeInTheDocument();
    expect(screen.queryByTestId('mentee-avatar-error')).toBeNull();
  });

  it('clears a step error as soon as the field is fixed (no stale errors)', async () => {
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請輸入姓名')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: 'Jack' },
    });
    await waitFor(() =>
      expect(screen.queryByText('請輸入姓名')).not.toBeInTheDocument()
    );
  });

  it.each([
    {
      index: 2,
      title: '服務與專長',
      values: { have_topic: [], have_skill: [] },
      invalidKeys: ['have_topic', 'have_skill'],
    },
    {
      index: 3,
      title: '工作經驗',
      values: { work_experiences: [] },
      invalidKeys: ['work_experiences'],
    },
    {
      index: 4,
      title: '教育經歷',
      values: { educations: [] },
      invalidKeys: ['educations'],
    },
  ])(
    'blocks $title until it has at least one entry',
    async ({ index, title, values, invalidKeys }) => {
      render(
        <Harness
          initialStepIndex={index}
          values={{ ...completeMentorValues, ...values }}
        />
      );
      fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
      await waitFor(() =>
        expect(trackFormValidationFailed).toHaveBeenCalledWith(
          expect.objectContaining({ step: index + 1, invalidKeys })
        )
      );
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        title
      );
    }
  );

  it('a fast double click on 下一步 only advances one step', async () => {
    render(<Harness values={completeMentorValues} />);
    const next = await screen.findByRole('button', { name: '下一步' });
    fireEvent.click(next);
    fireEvent.click(next);
    expect(await heading('基本資料')).toBeInTheDocument();
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '基本資料'
    );
  });

  it('a double click on step 5 does not press 完成建立 on step 6', async () => {
    const onSubmit = vi.fn();
    render(
      <Harness
        initialStepIndex={4}
        values={completeMentorValues}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await heading('個人連結')).toBeInTheDocument();
    // Second click of the double click lands on the new page's button.
    fireEvent.click(screen.getByRole('button', { name: '完成建立' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not log a validation failure for an ignored repeat click', async () => {
    render(<Harness values={completeMentorValues} />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await heading('基本資料')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(trackFormValidationFailed).not.toHaveBeenCalled();
  });

  it('has a hidden submit button so Enter advances in real browsers (implicit submission)', async () => {
    const { container } = render(<Harness />);
    await heading('歡迎註冊成為導師');
    const submit = container.querySelector('form button[type="submit"]');
    expect(submit).not.toBeNull();
    expect(submit).toHaveAttribute('aria-hidden', 'true');
    expect(submit).toHaveAttribute('tabindex', '-1');
  });

  it('pressing Enter inside a field advances the step instead of saving', async () => {
    const onSubmit = vi.fn();
    render(<Harness values={completeMentorValues} onSubmit={onSubmit} />);
    const form = (await screen.findByPlaceholderText('請輸入姓名')).closest(
      'form'
    );
    expect(form).not.toBeNull();
    fireEvent.submit(form as HTMLFormElement);
    expect(await heading('基本資料')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('MentorOnboardingWizard analytics feature (#1055)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('marks the shared work section as onboarding', async () => {
    render(<Harness initialStepIndex={3} />);
    expect(await screen.findByTestId('job-experience-section')).toHaveAttribute(
      'data-analytics-feature-prop',
      'onboarding'
    );
  });

  it('marks the shared education section as onboarding', async () => {
    render(<Harness initialStepIndex={4} />);
    expect(await screen.findByTestId('education-section')).toHaveAttribute(
      'data-analytics-feature-prop',
      'onboarding'
    );
  });
});
