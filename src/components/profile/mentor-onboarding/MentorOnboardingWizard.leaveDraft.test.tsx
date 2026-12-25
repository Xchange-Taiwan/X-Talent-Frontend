import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/analytics', () => ({
  trackButtonClick: vi.fn(),
  trackEvent: vi.fn(),
  trackFormValidationFailed: vi.fn(),
}));
vi.mock('@/components/profile/edit/AvatarSection', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/components/profile/edit/AvatarSection')
  >()),
  AvatarSection: () => <div data-testid="avatar-section" />,
}));
vi.mock('@/components/profile/edit/CategoryMultiSelectField', () => ({
  CategoryMultiSelectField: ({ name }: { name: string }) => (
    <div data-testid={`multiselect-${name}`} />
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
    ComboboxField: ({ name }: { name: string }) => (
      <div data-testid={`combobox-${name}`} />
    ),
  };
});
vi.mock('@/components/profile/edit/JobExperienceSection', () => ({
  JobExperienceSection: () => <div data-testid="job-experience-section" />,
}));
vi.mock('@/components/profile/edit/educationSection/educationSection', () => ({
  EducationSection: () => <div data-testid="education-section" />,
}));
vi.mock('@/components/profile/edit/LinkSection', () => ({
  LinksSection: () => <div data-testid="links-section" />,
}));

import {
  loadOnboardingDraft,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { MentorOnboardingWizard } from './MentorOnboardingWizard';

const follow = vi.fn();
const onExit = vi.fn();

function Harness({ guarded = true }: { guarded?: boolean }) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true, true)),
    defaultValues: { ...defaultValues, is_mentor: true },
  });
  return (
    <>
      <a
        href="/mentors"
        onClick={(event) => {
          event.preventDefault();
          follow(event.currentTarget.getAttribute('href'));
        }}
      >
        尋找導師
      </a>
      <MentorOnboardingWizard
        form={form}
        locationOptions={[{ value: 'TWN', label: '台灣' }]}
        locations={[{ value: 'TWN', text: '台灣' }]}
        industries={[{ subject_group: 'software', subject: '軟體' }]}
        haveTopicCategories={[]}
        haveSkillCategories={[]}
        isSaving={false}
        onAvatarFileChange={vi.fn()}
        onSubmit={vi.fn()}
        onExit={onExit}
        guard={guarded ? { userId: 5 } : undefined}
      />
    </>
  );
}

describe('MentorOnboardingWizard leave prompt and draft (#1022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/profile/5/edit');
    window.localStorage.clear();
    resumeOnboardingDraftSaving(5, 'mentor');
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('asks 離開資料建立 for a header link on step 1 with nothing typed', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('離開資料建立');
    expect(follow).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '離開' }));
    expect(follow).toHaveBeenCalledWith('/mentors');
  });

  it('asks before 上一步 on step 1 leaves the flow, and leaves on 離開', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('離開資料建立');
    expect(onExit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '繼續填寫' }));
    expect(onExit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    fireEvent.click(await screen.findByRole('button', { name: '離開' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('has no prompt and no draft link without a guard', () => {
    render(<Harness guarded={false} />);
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('繼續上次填寫 restores the values and jumps to the saved step', async () => {
    saveOnboardingDraft(5, 'mentor', {
      step: 3,
      values: {
        name: 'Jack',
        about: '十年前端經驗',
        links: {
          ...defaultValues.links,
          linkedin: 'https://www.linkedin.com/in/jack',
        },
      },
    });
    render(<Harness />);
    fireEvent.click(
      await screen.findByRole('button', { name: '繼續上次填寫' })
    );

    expect(
      await screen.findByRole('heading', { level: 2, name: '工作經驗' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('job-experience-section')).toBeInTheDocument();

    // The text fields are on the earlier steps: walk back to check them.
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    fireEvent.click(await screen.findByRole('button', { name: '上一步' }));
    expect(await screen.findByDisplayValue('十年前端經驗')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await screen.findByPlaceholderText('請輸入姓名')).toHaveValue(
      'Jack'
    );
    expect(
      screen.getByPlaceholderText('https://www.linkedin.com/in/yourname')
    ).toHaveValue('https://www.linkedin.com/in/jack');
  });

  it('saves the typed values and the step as the mentor draft', async () => {
    const { unmount } = render(<Harness />);
    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: 'Jack' },
    });
    unmount();
    await waitFor(() =>
      expect(loadOnboardingDraft(5, 'mentor')).toMatchObject({
        step: 0,
        values: { name: 'Jack' },
      })
    );
    expect(loadOnboardingDraft(5, 'mentee')).toBeNull();
  });
});
