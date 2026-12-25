import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: { user: { id: '1', name: 'Test User', avatar: '' } },
    status: 'authenticated',
  }),
}));

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type OnboardingRole,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { TagCatalogGroupVO } from '@/types/tagCatalog';

import OnboardingUI from './ui';

const SAMPLE_GROUPS: TagCatalogGroupVO[] = [
  {
    language: 'zh_TW',
    subject_group: 'software',
    subject: '軟體開發',
    leaves: [
      {
        tag_id: 1,
        language: 'zh_TW',
        subject_group: 'fe',
        subject: '前端工程師',
      },
    ],
  },
];

function Harness({
  initialRole = 'mentee',
  initialAvatar = '',
  initialPositions = [],
  initialSkills = [],
  initialTopics = [],
  isSubmitting = false,
  onInspectForm,
}: {
  initialRole?: OnboardingRole;
  initialAvatar?: string;
  initialPositions?: string[];
  initialSkills?: string[];
  initialTopics?: string[];
  isSubmitting?: boolean;
  onInspectForm?: (values: ProfileFormInput) => void;
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: {
      ...onboardingDefaultValues,
      role: initialRole,
      avatar: initialAvatar,
      name: '陳大明',
      want_position: initialPositions,
      want_skill: initialSkills,
      want_topic: initialTopics,
    },
  });
  const role = form.watch('role') ?? initialRole;

  const watchedPos = form.watch('want_position');
  const watchedSkill = form.watch('want_skill');
  const watchedTopic = form.watch('want_topic');
  onInspectForm?.(form.getValues());

  return (
    <>
      <OnboardingUI
        role={role}
        onRoleChange={(next) => {
          form.setValue('role', next);
          form.clearErrors();
        }}
        form={form}
        locations={[{ value: 'TWN', text: '台灣' }]}
        industries={[{ subject_group: 'TECH', subject: '科技業' }]}
        haveTopicGroups={SAMPLE_GROUPS}
        haveSkillGroups={SAMPLE_GROUPS}
        wantPositionGroups={SAMPLE_GROUPS}
        wantSkillGroups={SAMPLE_GROUPS}
        wantTopicGroups={SAMPLE_GROUPS}
        onAvatarFileChange={() => {}}
        onSelectPresetAvatar={(code) => form.setValue('avatar', code)}
        isSubmitting={isSubmitting}
        onSubmit={async () => {
          await form.trigger();
        }}
      />
      <output data-testid="flat-positions">{watchedPos.join(',')}</output>
      <output data-testid="flat-skills">{watchedSkill.join(',')}</output>
      <output data-testid="flat-topics">{watchedTopic.join(',')}</output>
    </>
  );
}

describe('OnboardingUI single-page dual-role (#836 A-4 & #970 release gate)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hides RoleSelectorCards and shows the Mentee-only 4-step wizard by default (#970, #993)', () => {
    render(<Harness initialRole="mentor" />);

    expect(
      screen.queryByTestId('onboarding-role-mentor')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '雙軌身分說明' })
    ).not.toBeInTheDocument();
    const title = screen.getByRole('heading', { level: 2, name: '個人資料' });
    expect(title).toBeInTheDocument();
    expect(title.closest('.bg-background-onboarding')).not.toBeNull();
    expect(
      screen.getByRole('progressbar', { name: '資料建立進度' })
    ).toHaveAttribute('aria-valuemax', '4');
    expect(
      screen.queryByText('我已閱讀並同意導師規範')
    ).not.toBeInTheDocument();
    // Nothing to go back to on the first registration page.
    expect(
      screen.queryByRole('button', { name: '上一步' })
    ).not.toBeInTheDocument();
  });

  it('marks the single-page 提交 button busy while submitting, keeping the shared primary fill (#1010)', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    const { rerender } = render(<Harness />);
    const submit = screen.getByRole('button', { name: '提交' });
    expect(submit).toBeEnabled();
    expect(submit).not.toHaveAttribute('aria-busy');

    rerender(<Harness isSubmitting />);
    const busy = screen.getByRole('button', { name: /提交中/ });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy).toHaveClass(
      'bg-action-primary',
      'aria-busy:disabled:bg-action-primary'
    );
  });

  it('reports the single-page 提交 as onboarding_submit_click, and nothing while busy (X-Tracker #1032)', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    const { rerender } = render(<Harness />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '提交' })
      )
    ).toEqual({
      buttonId: 'onboarding_submit_click',
      feature: 'onboarding',
      location: 'onboarding',
    });

    rerender(<Harness isSubmitting />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: /提交中/ })
      )
    ).toBeNull();
  });

  it('switches immediately between Mentee fields and Mentor dynamic sub-sections on a single page when NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2=true', async () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    render(<Harness />);

    expect(
      screen.getByRole('heading', { name: '該如何稱呼你呢？' })
    ).toBeInTheDocument();
    expect(screen.getByText('有興趣多了解的職位')).toBeInTheDocument();
    expect(
      screen.queryByText('我已閱讀並同意導師規範')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('onboarding-role-mentor'));

    expect(screen.getByText('我已閱讀並同意導師規範')).toBeInTheDocument();
    expect(screen.getByText('關於我')).toBeInTheDocument();
    expect(screen.getByText('服務與專長')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('工作經驗')).toBeInTheDocument();
      expect(screen.getByText('教育經歷')).toBeInTheDocument();
      expect(screen.getByText('個人連結')).toBeInTheDocument();
    });
    expect(screen.queryByText('有興趣多了解的職位')).not.toBeInTheDocument();
  });

  it('keeps skills and topics when a position is unchecked, since they are not bound to positions (#1000)', () => {
    // Single-page layout (dual-track switch on). The wizard's cross-step
    // version is covered in MenteeOnboardingWizard.test.tsx.
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    render(
      <Harness
        initialPositions={['fe']}
        initialSkills={['fe']}
        initialTopics={['fe']}
      />
    );

    expect(screen.getByTestId('flat-positions')).toHaveTextContent('fe');
    expect(screen.getByTestId('flat-skills')).toHaveTextContent('fe');
    expect(screen.getByTestId('flat-topics')).toHaveTextContent('fe');

    fireEvent.click(screen.getByRole('button', { name: '新增職位' }));
    fireEvent.click(screen.getByRole('button', { name: /軟體開發/ }));
    fireEvent.click(screen.getByRole('checkbox'));

    expect(screen.getByTestId('flat-positions')).toHaveTextContent(/^$/);
    expect(screen.getByTestId('flat-skills')).toHaveTextContent('fe');
    expect(screen.getByTestId('flat-topics')).toHaveTextContent('fe');
  });

  it('shows Google OAuth prefill photo confirmation hint only in Mentor mode and clears role validation errors when switching roles', async () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    render(
      <Harness
        initialRole="mentee"
        initialAvatar="https://lh3.googleusercontent.com/a/ACg8oc=s512-c"
      />
    );

    expect(
      screen.queryByText('請確認預填頭像為本人真實照片，或點擊更換照片。')
    ).not.toBeInTheDocument();

    // Trigger Mentee validation errors first
    fireEvent.click(screen.getByRole('button', { name: '提交' }));
    expect(await screen.findByText('請至少選擇一個職位')).toBeInTheDocument();

    // Switch to Mentor -> clears Mentee errors and displays Google prefill avatar confirmation hint
    fireEvent.click(screen.getByTestId('onboarding-role-mentor'));
    expect(screen.queryByText('請至少選擇一個職位')).not.toBeInTheDocument();
    expect(
      screen.getByText('請確認預填頭像為本人真實照片，或點擊更換照片。')
    ).toBeInTheDocument();
  });
});
