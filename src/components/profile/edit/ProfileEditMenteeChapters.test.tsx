import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Category } from '@/components/ui/category-multi-select';
import { Form } from '@/components/ui/form';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { CHAPTER_SCROLL_MARGIN } from './editorLayout';
import {
  getProfileEditChapters,
  PROFILE_EDIT_CHAPTER_IDS,
} from './ProfileEditChapterNav';
import {
  ProfileEditExperienceChapters,
  type ProfileEditExperienceSections,
  ProfileEditMenteeChapters,
} from './ProfileEditMenteeChapters';

const categories: Category[] = [
  { key: 'k', label: 'K', options: [{ value: 'v', label: 'V' }] },
];
const industries = [{ subject: '軟體及網路相關業', subject_group: 'SOFTWARE' }];
const locations = [{ value: 'TWN', text: '臺灣' }];

const jobSpy = vi.fn();
const eduSpy = vi.fn();
const linksSpy = vi.fn();

/** Stub sections: the chapters only decide where and with what props. */
const sections: ProfileEditExperienceSections = {
  JobExperienceSection: (props) => {
    jobSpy(props);
    return <div data-testid="job-section" />;
  },
  EducationSection: (props) => {
    eduSpy(props);
    return <div data-testid="education-section" />;
  },
  LinksSection: (props) => {
    linksSpy(props);
    return <div data-testid="links-section" id={props.id} />;
  },
};

function MenteeHarness() {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(false)),
    defaultValues: { ...defaultValues, is_mentor: false },
  });
  return (
    <Form {...form}>
      <form data-testid="form">
        <ProfileEditMenteeChapters
          form={form}
          industries={industries}
          locations={locations}
          wantPositionCategories={categories}
          wantSkillCategories={categories}
          wantTopicCategories={categories}
          sections={sections}
        />
      </form>
    </Form>
  );
}

function MentorHarness() {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true)),
    defaultValues: { ...defaultValues, is_mentor: true },
  });
  return (
    <Form {...form}>
      <form data-testid="form">
        <ProfileEditExperienceChapters
          form={form}
          isMentor
          industries={industries}
          locations={locations}
          sections={sections}
        />
      </form>
    </Form>
  );
}

const requiredStar = (title: string) =>
  screen.getByText(title).querySelector('[aria-hidden="true"]');

describe('ProfileEditMenteeChapters (#1007)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    jobSpy.mockClear();
    eduSpy.mockClear();
    linksSpy.mockClear();
  });

  it('renders the mentee chapters the chapter nav points to, in nav order, as direct form children', () => {
    render(<MenteeHarness />);
    const form = screen.getByTestId('form');
    const ids = Array.from(form.children).map((el) => el.id);
    expect(ids).toEqual(
      getProfileEditChapters(false)
        .slice(2)
        .map((chapter) => chapter.id)
    );
    expect(ids[0]).toBe(PROFILE_EDIT_CHAPTER_IDS.menteePreferences);
  });

  it('gives every chapter target the header-clearing scroll margin', () => {
    render(<MenteeHarness />);
    for (const id of [
      PROFILE_EDIT_CHAPTER_IDS.menteePreferences,
      PROFILE_EDIT_CHAPTER_IDS.workExperiences,
      PROFILE_EDIT_CHAPTER_IDS.educations,
    ]) {
      expect(document.getElementById(id)?.className, id).toBe(
        CHAPTER_SCROLL_MARGIN
      );
    }
    expect(linksSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        id: PROFILE_EDIT_CHAPTER_IDS.links,
        className: CHAPTER_SCROLL_MARGIN,
      })
    );
  });

  it('passes the mentee props to the injected experience sections', () => {
    render(<MenteeHarness />);
    expect(screen.getByTestId('job-section')).toBeInTheDocument();
    expect(screen.getByTestId('education-section')).toBeInTheDocument();
    expect(jobSpy).toHaveBeenCalledWith(
      expect.objectContaining({ isMentor: false, industries, locations })
    );
    expect(eduSpy).toHaveBeenCalledWith(
      expect.objectContaining({ isMentor: false })
    );
  });

  it('marks positions required while dual-track v2 is off; skills and topics stay unmarked (#1009 Q12)', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'false');
    render(<MenteeHarness />);
    expect(requiredStar('有興趣多了解的職位')).toHaveTextContent('*');
    expect(requiredStar('想加強的技能')).toBeNull();
    expect(requiredStar('想了解的主題')).toBeNull();
  });

  it('drops the positions * when dual-track v2 is on', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DUAL_TRACK_V2', 'true');
    render(<MenteeHarness />);
    expect(requiredStar('有興趣多了解的職位')).toBeNull();
  });
});

describe('ProfileEditExperienceChapters (#1007)', () => {
  it('renders the shared work / education / links chapters for mentors', () => {
    render(<MentorHarness />);
    const ids = Array.from(screen.getByTestId('form').children).map(
      (el) => el.id
    );
    expect(ids).toEqual([
      PROFILE_EDIT_CHAPTER_IDS.workExperiences,
      PROFILE_EDIT_CHAPTER_IDS.educations,
      PROFILE_EDIT_CHAPTER_IDS.links,
    ]);
    expect(jobSpy).toHaveBeenCalledWith(
      expect.objectContaining({ isMentor: true })
    );
  });
});
