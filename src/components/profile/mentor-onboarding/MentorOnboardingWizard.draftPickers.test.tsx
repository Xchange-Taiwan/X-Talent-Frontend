import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/analytics', () => ({
  trackEvent: vi.fn(),
  trackFormValidationFailed: vi.fn(),
}));
vi.mock('@/components/profile/edit/AvatarSection', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/components/profile/edit/AvatarSection')
  >()),
  AvatarSection: () => <div data-testid="avatar-section" />,
}));

import {
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import {
  createProfileFormSchema,
  defaultValues,
  MENTOR_MAX_HAVE_TAGS,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { MentorOnboardingWizard } from './MentorOnboardingWizard';

const topicCategories = [
  {
    key: 'career',
    label: '職涯',
    options: [
      { value: 'RESUME', label: '履歷健檢' },
      { value: 'INTERVIEW', label: '模擬面談' },
    ],
  },
];
const skillCategories = [
  {
    key: 'frontend',
    label: '前端',
    options: [
      { value: 'REACT', label: 'React 開發' },
      { value: 'TYPESCRIPT', label: 'TypeScript 型別' },
    ],
  },
];

function Harness() {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true, true)),
    defaultValues: { ...defaultValues, is_mentor: true },
  });
  return (
    <MentorOnboardingWizard
      form={form}
      locationOptions={[{ value: 'TWN', label: '台灣' }]}
      locations={[{ value: 'TWN', text: '台灣' }]}
      industries={[{ subject_group: 'software', subject: '軟體' }]}
      haveTopicCategories={topicCategories}
      haveSkillCategories={skillCategories}
      isSaving={false}
      onAvatarFileChange={vi.fn()}
      onSubmit={vi.fn()}
      onExit={vi.fn()}
      guard={{ userId: 5 }}
    />
  );
}

describe('MentorOnboardingWizard draft restore in the #1021 pickers (#1022)', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/profile/5/edit');
    window.localStorage.clear();
    resumeOnboardingDraftSaving(5, 'mentor');
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows the restored services and skills as chips with the count out of MENTOR_MAX_HAVE_TAGS', async () => {
    saveOnboardingDraft(5, 'mentor', {
      step: 2,
      values: {
        have_topic: ['RESUME', 'INTERVIEW'],
        have_skill: ['REACT'],
      },
    });
    render(<Harness />);
    fireEvent.click(
      await screen.findByRole('button', { name: '繼續上次填寫' })
    );

    expect(
      await screen.findByRole('heading', { level: 2, name: '服務與專長' })
    ).toBeInTheDocument();
    expect(
      await screen.findByText(`已選 2 / ${MENTOR_MAX_HAVE_TAGS}`)
    ).toBeInTheDocument();
    expect(
      screen.getByText(`已選 1 / ${MENTOR_MAX_HAVE_TAGS}`)
    ).toBeInTheDocument();
    expect(screen.getByText('履歷健檢')).toBeInTheDocument();
    expect(screen.getByText('模擬面談')).toBeInTheDocument();
    expect(screen.getByText('React 開發')).toBeInTheDocument();
    expect(screen.queryByText('TypeScript 型別')).not.toBeInTheDocument();
  });
});
