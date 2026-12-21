import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: { user: { id: '1', name: 'Test User', avatar: '' } },
    status: 'authenticated',
  }),
}));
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

import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import OnboardingUI from './ui';

// X-Tracker #1055: the shared experience sections on /auth/onboarding belong
// to onboarding, like every other event on this page.

const role = 'mentor' as const;

function Harness() {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: { ...onboardingDefaultValues, role, name: '測試' },
  });
  return (
    <OnboardingUI
      role={role}
      onRoleChange={() => {}}
      form={form}
      locations={[]}
      industries={[]}
      haveTopicGroups={[]}
      haveSkillGroups={[]}
      wantPositionGroups={[]}
      wantSkillGroups={[]}
      wantTopicGroups={[]}
      onAvatarFileChange={() => {}}
      onSelectPresetAvatar={() => {}}
      isSubmitting={false}
      onSubmit={async () => {}}
    />
  );
}

describe('OnboardingUI analytics feature (#1055)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('marks the shared work and education sections as onboarding', async () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    render(<Harness />);
    expect(await screen.findByTestId('job-experience-section')).toHaveAttribute(
      'data-analytics-feature-prop',
      'onboarding'
    );
    expect(await screen.findByTestId('education-section')).toHaveAttribute(
      'data-analytics-feature-prop',
      'onboarding'
    );
  });
});
