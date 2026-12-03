import { zodResolver } from '@hookform/resolvers/zod';
import { act, render, screen } from '@testing-library/react';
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

import {
  getProfileEditChapters,
  PROFILE_EDIT_CHAPTER_IDS,
  ProfileEditChapterNav,
} from './ProfileEditChapterNav';
import {
  PROFILE_EDIT_LINKS_SECTION_ID,
  ProfileEditExperienceChapters,
  type ProfileEditExperienceSections,
  ProfileEditMenteeChapters,
  ProfileEditMentorChapters,
} from './ProfileEditChapters';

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

  // The editor content gives every control the sticky-chrome scroll margin
  // (EDITOR_CONTENT_SCROLL_MARGIN_CLASSES); chapters need none of their own.
  it('leaves the chapter targets without a scroll margin of their own', () => {
    render(<MenteeHarness />);
    for (const id of [
      PROFILE_EDIT_CHAPTER_IDS.menteePreferences,
      PROFILE_EDIT_CHAPTER_IDS.workExperiences,
      PROFILE_EDIT_CHAPTER_IDS.educations,
      PROFILE_EDIT_CHAPTER_IDS.links,
    ]) {
      expect(document.getElementById(id)?.className, id).not.toMatch(
        /scroll-m/
      );
    }
  });

  it('renders the 個人連結 chapter target itself, around the (lazily loaded) links section, which gets its own id', () => {
    render(<MenteeHarness />);
    const chapter = document.getElementById(PROFILE_EDIT_CHAPTER_IDS.links)!;
    expect(chapter.tagName).toBe('DIV');
    expect(chapter).toContainElement(screen.getByTestId('links-section'));
    expect(linksSpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: PROFILE_EDIT_LINKS_SECTION_ID })
    );
    expect(linksSpy.mock.calls[0][0]).not.toHaveProperty('className');
    expect(PROFILE_EDIT_LINKS_SECTION_ID).not.toBe(
      PROFILE_EDIT_CHAPTER_IDS.links
    );
    // Exactly one element answers to #links.
    expect(document.querySelectorAll('#links')).toHaveLength(1);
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

describe('個人連結 in the chapter nav while the links section loads lazily (#1007)', () => {
  /** Records what the nav observes and lets the test report intersections. */
  class FakeIntersectionObserver {
    static instances: FakeIntersectionObserver[] = [];
    readonly observed = new Set<Element>();
    constructor(private readonly callback: IntersectionObserverCallback) {
      FakeIntersectionObserver.instances.push(this);
    }
    observe = (el: Element) => this.observed.add(el);
    unobserve = (el: Element) => this.observed.delete(el);
    disconnect = () => this.observed.clear();
    takeRecords = () => [];
    reportVisible(el: Element) {
      this.callback(
        [
          {
            target: el,
            isIntersecting: true,
            boundingClientRect: el.getBoundingClientRect(),
          } as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver
      );
    }
  }

  /** Like next/dynamic with ssr:false: nothing on mount, the section later. */
  let revealLinks: () => void = () => undefined;
  const lateSections: ProfileEditExperienceSections = {
    ...sections,
    LinksSection: (props) => {
      const [loaded, setLoaded] = React.useState(false);
      revealLinks = () => setLoaded(true);
      return loaded ? <div data-testid="links-section" id={props.id} /> : null;
    },
  };

  function PageHarness() {
    const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
      resolver: zodResolver(createProfileFormSchema(false)),
      defaultValues: { ...defaultValues, is_mentor: false },
    });
    return (
      <>
        <ProfileEditChapterNav isMentor={false} />
        <Form {...form}>
          <form>
            <ProfileEditMenteeChapters
              form={form}
              industries={industries}
              locations={locations}
              wantPositionCategories={categories}
              wantSkillCategories={categories}
              wantTopicCategories={categories}
              sections={lateSections}
            />
          </form>
        </Form>
      </>
    );
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    FakeIntersectionObserver.instances = [];
  });

  it('observes the 個人連結 target from mount and highlights it on scroll, before and after the section loads', () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    render(<PageHarness />);

    const [observer] = FakeIntersectionObserver.instances;
    const linksTarget = document.getElementById(PROFILE_EDIT_CHAPTER_IDS.links);
    expect(linksTarget).not.toBeNull();
    expect(observer.observed.has(linksTarget!)).toBe(true);
    expect(screen.queryByTestId('links-section')).not.toBeInTheDocument();

    act(() => revealLinks());
    expect(screen.getByTestId('links-section')).toBeInTheDocument();
    // Still the same observed element once the lazy section has mounted.
    expect(document.getElementById(PROFILE_EDIT_CHAPTER_IDS.links)).toBe(
      linksTarget
    );

    act(() => observer.reportVisible(linksTarget!));
    expect(screen.getByRole('button', { name: '個人連結' })).toHaveAttribute(
      'aria-current',
      'location'
    );
  });
});

function MentorChaptersHarness() {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true)),
    defaultValues: { ...defaultValues, is_mentor: true },
  });
  return (
    <Form {...form}>
      <form data-testid="form">
        <ProfileEditMentorChapters
          form={form}
          industries={industries}
          locations={locations}
          haveTopicCategories={categories}
          haveSkillCategories={categories}
          sections={sections}
        />
      </form>
    </Form>
  );
}

describe('ProfileEditMentorChapters (#1007)', () => {
  afterEach(() => {
    jobSpy.mockClear();
    eduSpy.mockClear();
    linksSpy.mockClear();
  });

  it('renders the mentor chapters the chapter nav points to, in nav order, as direct form children', () => {
    render(<MentorChaptersHarness />);
    const ids = Array.from(screen.getByTestId('form').children).map(
      (el) => el.id
    );
    expect(ids).toEqual(
      getProfileEditChapters(true)
        .slice(2)
        .map((chapter) => chapter.id)
    );
    expect(ids[0]).toBe(PROFILE_EDIT_CHAPTER_IDS.mentorExpertise);
  });

  it('groups 我能提供的服務 and 專業能力 under one divider', () => {
    render(<MentorChaptersHarness />);
    const chapter = document.getElementById(
      PROFILE_EDIT_CHAPTER_IDS.mentorExpertise
    )!;
    expect(chapter).toHaveClass(
      'border-background-border',
      'space-y-8',
      'border-t',
      'pt-8'
    );
    expect(chapter.className).not.toMatch(/scroll-m/);
    expect(Array.from(chapter.children).map((el) => el.id)).toEqual([
      'have_topic',
      'have_skill',
    ]);
    for (const id of ['have_topic', 'have_skill']) {
      // option-a rows without their own divider.
      expect(document.getElementById(id)).not.toHaveClass('border-t');
    }
    for (const title of ['我能提供的服務', '專業能力']) {
      expect(requiredStar(title)).toHaveTextContent('*');
    }
    expect(
      screen.getByText('選擇最有把握協助的項目。建議選擇 2–4 項。')
    ).toBeInTheDocument();
    expect(
      screen.getByText('加入學員可能搜尋的技能。建議選擇 3–8 項。')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /新增服務/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /新增技能/ })
    ).toBeInTheDocument();
  });

  it('passes the mentor props to the injected experience sections', () => {
    render(<MentorChaptersHarness />);
    expect(jobSpy).toHaveBeenCalledWith(
      expect.objectContaining({ isMentor: true, industries, locations })
    );
    expect(eduSpy).toHaveBeenCalledWith(
      expect.objectContaining({ isMentor: true })
    );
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
