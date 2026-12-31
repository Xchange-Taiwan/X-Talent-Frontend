import { describe, expect, it } from 'vitest';

import {
  createProfileFormSchema,
  defaultValues,
  educationSchema,
  jobSchema,
  MENTEE_MAX_WANT_POSITIONS,
  onboardingDefaultValues,
} from '@/schemas/profileSchema';

const mentorRequiredFields = {
  about: '關於我',
  industry: '軟體業',
  have_topic: ['topic-1'],
  have_skill: ['skill-1'],
  work_experiences: [
    {
      id: 1,
      job: '工程師',
      company: '公司',
      job_period_start: '2020',
      job_period_end: '2021',
      industry: '軟體業',
      job_location: '台北',
      description: '工作內容',
    },
  ],
  educations: [
    {
      id: 1,
      subject: '資工',
      school: '學校',
      education_period_start: '2016',
      education_period_end: '2020',
    },
  ],
};

const baseData = {
  ...defaultValues,
  name: '測試使用者',
  location: 'TWN',
  years_of_experience: '3',
  want_position: ['position-1'],
  want_skill: ['skill-1'],
  want_topic: ['topic-1'],
};

describe('createProfileFormSchema mentor avatar requirement', () => {
  it('mentor with an existing avatar URL passes', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: 'https://example.com/avatar.png',
      avatarFile: undefined,
    });
    expect(result.success).toBe(true);
  });

  it('mentor with a newly uploaded avatarFile passes', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: '',
      avatarFile: new File(['avatar'], 'avatar.png', { type: 'image/png' }),
    });
    expect(result.success).toBe(true);
  });

  it('mentor with neither avatar nor avatarFile fails with 請上傳本人照片', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: '',
      avatarFile: undefined,
    });
    expect(result.success).toBe(false);
    const issue = result.error!.issues.find((i) => i.path[0] === 'avatarFile');
    expect(issue?.message).toBe('請上傳本人照片');
  });

  it('mentee with neither avatar nor avatarFile passes', () => {
    const result = createProfileFormSchema(false).safeParse({
      ...baseData,
      avatar: '',
      avatarFile: undefined,
    });
    expect(result.success).toBe(true);
  });
});

describe('createProfileFormSchema conditional validations (Mentor vs Mentee)', () => {
  it('mentor is validated for required fields', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: 'https://example.com/avatar.png',
      industry: '',
      about: '',
    });
    expect(result.success).toBe(false);
    const issues = result.error!.issues;
    expect(
      issues.some((i) => i.path[0] === 'industry' && i.message === '請選擇產業')
    ).toBe(true);
    expect(
      issues.some((i) => i.path[0] === 'about' && i.message === '請填寫關於我')
    ).toBe(true);
  });

  it('mentor is validated for topic and skill array lengths', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: 'https://example.com/avatar.png',
      have_topic: [],
      have_skill: [],
    });
    expect(result.success).toBe(false);
    const issues = result.error!.issues;
    expect(
      issues.some(
        (i) => i.path[0] === 'have_topic' && i.message === '請至少選擇一項服務'
      )
    ).toBe(true);
    expect(
      issues.some(
        (i) => i.path[0] === 'have_skill' && i.message === '請至少選擇一項技能'
      )
    ).toBe(true);
  });

  it('mentee succeeds without industry, about, topics, or skills', () => {
    const result = createProfileFormSchema(false).safeParse({
      ...baseData,
      avatar: '',
      avatarFile: undefined,
      industry: undefined,
      about: undefined,
      have_topic: [],
      have_skill: [],
    });
    expect(result.success).toBe(true);
  });

  it('enforces max 20 characters on name', () => {
    const atLimit = createProfileFormSchema(false).safeParse({
      ...baseData,
      name: '王'.repeat(20),
    });
    expect(atLimit.success).toBe(true);

    const overLimit = createProfileFormSchema(false).safeParse({
      ...baseData,
      name: '王'.repeat(21),
    });
    expect(overLimit.success).toBe(false);
    expect(
      overLimit.error?.issues.some(
        (i) => i.path[0] === 'name' && i.message === '最多不可超過 20 字'
      )
    ).toBe(true);
  });

  it('enforces max 10 items on have_topic and have_skill for mentees', () => {
    const elevenItems = Array.from({ length: 11 }, (_, idx) => `item-${idx}`);
    const result = createProfileFormSchema(false).safeParse({
      ...baseData,
      have_topic: elevenItems,
      have_skill: elevenItems,
    });
    expect(result.success).toBe(false);
    const issues = result.error!.issues;
    expect(
      issues.some(
        (i) => i.path[0] === 'have_topic' && i.message === '最多選 10 個'
      )
    ).toBe(true);
    expect(
      issues.some(
        (i) => i.path[0] === 'have_skill' && i.message === '最多選 10 個'
      )
    ).toBe(true);
  });
});

const baseEducation = {
  id: 1,
  subject: '資工',
  education_period_start: '2016',
  education_period_end: '2020',
};

describe('educationSchema school field (free-text school name)', () => {
  it('trims surrounding whitespace from the school name', () => {
    const result = educationSchema.safeParse({
      ...baseEducation,
      school: '  MIT  ',
    });
    expect(result.success).toBe(true);
    expect(result.success && result.data.school).toBe('MIT');
  });

  it('rejects a school name that is only whitespace', () => {
    const result = educationSchema.safeParse({
      ...baseEducation,
      school: '   ',
    });
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.some(
        (i) => i.path[0] === 'school' && i.message === '請選擇學校'
      )
    ).toBe(true);
  });

  it('accepts a school name at the 100 character limit', () => {
    const result = educationSchema.safeParse({
      ...baseEducation,
      school: 'A'.repeat(100),
    });
    expect(result.success).toBe(true);
  });

  it('rejects a school name over the 100 character limit', () => {
    const result = educationSchema.safeParse({
      ...baseEducation,
      school: 'A'.repeat(101),
    });
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.some(
        (i) => i.path[0] === 'school' && i.message === '學校名稱不可超過 100 字'
      )
    ).toBe(true);
  });
});

describe('jobSchema and educationSchema fields that are no longer preselected (#1008)', () => {
  const messagesByPath = (
    issues: { path: (string | number)[]; message: string }[]
  ) => new Map(issues.map((issue) => [issue.path.join('.'), issue.message]));

  it('rejects a job without an end year or a location', () => {
    const result = jobSchema.safeParse({
      id: 1,
      job: 'Engineer',
      company: 'XChange',
      job_period_start: '2020',
      job_period_end: '',
      industry: 'software',
      job_location: '',
      description: 'Frontend',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messagesByPath(result.error.issues)).toEqual(
      new Map([
        ['job_period_end', '請選擇結束年份'],
        ['job_location', '請輸入工作地點'],
      ])
    );
  });

  it('rejects an education entry without an end year', () => {
    const result = educationSchema.safeParse({
      id: 1,
      subject: '醫學工程',
      school: '中原大學',
      education_period_start: '2012',
      education_period_end: '',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(messagesByPath(result.error.issues)).toEqual(
      new Map([['education_period_end', '請選擇結束年份']])
    );
  });
});

describe('jobSchema and educationSchema chronological period rules (#898)', () => {
  const validJob = {
    id: 1,
    job: '資深前端工程師',
    company: 'XChange',
    job_period_start: '2020',
    job_period_end: '2023',
    industry: '軟體業',
    job_location: 'TWN',
    description: '負責系統架構設計',
  };

  it('rejects work experience when start year is greater than end year', () => {
    const result = jobSchema.safeParse({
      ...validJob,
      job_period_start: '2024',
      job_period_end: '2021',
    });
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.some(
        (i) =>
          i.path[0] === 'job_period_end' &&
          i.message === '開始年份不可大於結束年份'
      )
    ).toBe(true);
  });

  it('accepts work experience when start === end or end === "now"', () => {
    expect(
      jobSchema.safeParse({
        ...validJob,
        job_period_start: '2024',
        job_period_end: '2024',
      }).success
    ).toBe(true);
    expect(
      jobSchema.safeParse({
        ...validJob,
        job_period_start: '2024',
        job_period_end: 'now',
      }).success
    ).toBe(true);
  });

  it('rejects education entry when start year is greater than end year and accepts "now"', () => {
    const invalid = educationSchema.safeParse({
      ...baseEducation,
      school: '國立臺灣大學',
      education_period_start: '2025',
      education_period_end: '2021',
    });
    expect(invalid.success).toBe(false);
    expect(
      invalid.error?.issues.some(
        (i) =>
          i.path[0] === 'education_period_end' &&
          i.message === '開始年份不可大於結束年份'
      )
    ).toBe(true);

    const ongoing = educationSchema.safeParse({
      ...baseEducation,
      school: '國立臺灣大學',
      education_period_start: '2025',
      education_period_end: 'now',
    });
    expect(ongoing.success).toBe(true);
  });

  it('requires at least one work experience and education for mentors with expected messages', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: 'https://example.com/avatar.png',
      work_experiences: [],
      educations: [],
    });
    expect(result.success).toBe(false);
    const issues = result.error!.issues;
    expect(
      issues.some(
        (i) =>
          i.path[0] === 'work_experiences' &&
          i.message === '請填寫至少一項工作經歷'
      )
    ).toBe(true);
    expect(
      issues.some(
        (i) => i.path[0] === 'educations' && i.message === '請填寫至少一項學歷'
      )
    ).toBe(true);
  });
});

describe('createProfileFormSchema Option A Mentor vs Mentee rules (#959)', () => {
  it('blocks mentor with preset illustration avatar and returns 請上傳本人照片', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: '/avatars/default_1.webp',
      avatarFile: undefined,
    });
    expect(result.success).toBe(false);
    const issue = result.error?.issues.find((i) => i.path[0] === 'avatarFile');
    expect(issue?.message).toBe('請上傳本人照片');
  });

  it('allows mentor to save even when hidden Mentee want_* arrays are empty', () => {
    const result = createProfileFormSchema(true).safeParse({
      ...baseData,
      ...mentorRequiredFields,
      avatar: 'https://example.com/real-photo.jpg',
      want_position: [],
      want_skill: [],
      want_topic: [],
    });
    expect(result.success).toBe(true);
  });

  it('allows mentee to save with name, location and years_of_experience filled (want_* optional)', () => {
    const result = createProfileFormSchema(false).safeParse({
      ...defaultValues,
      name: '陳小華',
      avatar: '/avatars/default_3.webp',
      location: 'TWN',
      years_of_experience: '1_3',
      want_position: [],
      want_skill: [],
      want_topic: [],
    });
    expect(result.success).toBe(true);
  });

  it.each([
    ['location', '', '請選擇地區'],
    ['location', '  ', '請選擇地區'],
    ['location', undefined, '請選擇地區'],
    ['years_of_experience', '', '請選擇工作年資'],
    ['years_of_experience', '  ', '請選擇工作年資'],
    ['years_of_experience', undefined, '請選擇工作年資'],
  ])('blocks mentee save when %s is %j (#828)', (field, value, message) => {
    const result = createProfileFormSchema(false).safeParse({
      ...baseData,
      [field]: value,
    });
    expect(result.success).toBe(false);
    expect(
      result.error!.issues.map((i) => ({ path: i.path, message: i.message }))
    ).toEqual([{ path: [field], message }]);
  });

  it('lets a mentee pick up to 10 positions while skills and topics stay unbound (#1000)', () => {
    const tenPositions = Array.from({ length: 10 }, (_, i) => `pos${i}`);
    expect(MENTEE_MAX_WANT_POSITIONS).toBe(10);
    expect(
      createProfileFormSchema(false).safeParse({
        ...defaultValues,
        name: '陳小華',
        location: 'TWN',
        years_of_experience: '1_3',
        want_position: tenPositions,
        want_skill: ['system_performance'],
        want_topic: ['upward_management'],
      }).success
    ).toBe(true);

    const overLimit = createProfileFormSchema(false).safeParse({
      ...defaultValues,
      name: '陳小華',
      want_position: [...tenPositions, 'pos10'],
      want_skill: [],
      want_topic: [],
    });
    expect(overLimit.success).toBe(false);
    expect(
      overLimit.error?.issues.some(
        (i) => i.path[0] === 'want_position' && i.message === '最多選 10 個'
      )
    ).toBe(true);
  });

  it('blocks mentee save when requireMenteePosition is true (#970 release guard before #964) and want_position is empty', () => {
    const blocked = createProfileFormSchema(false, false, {
      requireMenteePosition: true,
    }).safeParse({
      ...defaultValues,
      name: '陳小華',
      want_position: [],
      want_skill: [],
      want_topic: [],
    });
    expect(blocked.success).toBe(false);
    expect(
      blocked.error?.issues.some(
        (i) =>
          i.path[0] === 'want_position' && i.message === '請至少選擇一個職位'
      )
    ).toBe(true);
  });

  it('saves a mentee with positions but no skills or topics, since they are not bound to positions (#1000)', () => {
    const result = createProfileFormSchema(false).safeParse({
      ...defaultValues,
      name: '陳小華',
      location: 'TWN',
      years_of_experience: '1_3',
      want_position: ['ad_creative', 'intl_trade'],
      want_skill: [],
      want_topic: [],
    });
    expect(result.success).toBe(true);
  });
});

it('enforces agreed_guidelines === true during mentor onboarding (D-1, #961)', () => {
  const blocked = createProfileFormSchema(true, true).safeParse({
    ...baseData,
    ...mentorRequiredFields,
    avatar: 'https://example.com/real-photo.jpg',
    agreed_guidelines: false,
  });
  expect(blocked.success).toBe(false);
  expect(
    blocked.error?.issues.some(
      (i) =>
        i.path[0] === 'agreed_guidelines' &&
        i.message === '請閱讀並勾選同意導師規範'
    )
  ).toBe(true);

  const passed = createProfileFormSchema(true, true).safeParse({
    ...baseData,
    ...mentorRequiredFields,
    avatar: 'https://example.com/real-photo.jpg',
    agreed_guidelines: true,
    links: { ...baseData.links, linkedin: 'https://www.linkedin.com/in/jack' },
  });
  expect(passed.success).toBe(true);
});

describe('createProfileFormSchema LinkedIn requirement for first-time mentor creation (#992)', () => {
  const mentorOnboardingData = {
    ...baseData,
    ...mentorRequiredFields,
    avatar: 'https://example.com/real-photo.jpg',
    agreed_guidelines: true,
  };

  it('requires a LinkedIn profile URL during mentor onboarding', () => {
    const blocked = createProfileFormSchema(true, true).safeParse({
      ...mentorOnboardingData,
      links: { ...baseData.links, linkedin: '  ' },
    });
    expect(blocked.success).toBe(false);
    const issue = blocked.error?.issues.find(
      (i) => i.path[0] === 'links' && i.path[1] === 'linkedin'
    );
    expect(issue?.message).toBe('請輸入 LinkedIn 連結');
  });

  it('still rejects a non-LinkedIn host during mentor onboarding', () => {
    const blocked = createProfileFormSchema(true, true).safeParse({
      ...mentorOnboardingData,
      links: { ...baseData.links, linkedin: 'https://example.com/jack' },
    });
    expect(blocked.success).toBe(false);
    expect(
      blocked.error?.issues.some(
        (i) => i.path[0] === 'links' && i.path[1] === 'linkedin'
      )
    ).toBe(true);
  });

  it('keeps LinkedIn optional when an existing mentor edits their profile', () => {
    const result = createProfileFormSchema(true, false).safeParse({
      ...mentorOnboardingData,
      links: { ...baseData.links, linkedin: '' },
    });
    expect(result.success).toBe(true);
  });
});

describe('createProfileFormSchema onboarding mode (#836 / #970 / #980)', () => {
  const onboardingSchema = createProfileFormSchema(false, false, {
    mode: 'onboarding',
  });

  it('validates Mentee single-page onboarding required fields (name, location, years_of_experience, want_position, want_skill, want_topic)', () => {
    const validMentee = onboardingSchema.safeParse({
      ...onboardingDefaultValues,
      role: 'mentee',
      name: 'John Doe',
      language: 'zh_TW',
      location: 'TWN',
      years_of_experience: '1_3',
      industry: 'TECH',
      want_position: ['pos1'],
      want_skill: ['skill1'],
      want_topic: ['topic1'],
    });
    expect(validMentee.success).toBe(true);

    const missingFields = onboardingSchema.safeParse({
      ...onboardingDefaultValues,
      role: 'mentee',
      name: '',
      location: '',
      years_of_experience: '',
      want_position: [],
      want_skill: [],
      want_topic: [],
    });
    expect(missingFields.success).toBe(false);
    if (!missingFields.success) {
      const byPath = new Map(
        missingFields.error.issues.map((i) => [i.path.join('.'), i.message])
      );
      expect(byPath.get('name')).toBe('請填寫 1–20 字的姓名');
      expect(byPath.get('location')).toBe('請選擇地區');
      expect(byPath.get('years_of_experience')).toBe('請選擇工作年資');
      expect(byPath.get('want_position')).toBe('請至少選擇一個職位');
      expect(byPath.get('want_skill')).toBe('請至少選擇一項技能');
      expect(byPath.get('want_topic')).toBe('請至少選擇一項主題');
    }
  });

  it('allows Mentee onboarding to pick several positions (#1000) and still caps skills/topics at 10', () => {
    const severalPositions = onboardingSchema.safeParse({
      ...onboardingDefaultValues,
      role: 'mentee',
      name: 'John Doe',
      location: 'TWN',
      years_of_experience: '1_3',
      want_position: ['pos1', 'pos2'],
      want_skill: ['skill1'],
      want_topic: ['topic1'],
    });
    expect(severalPositions.success).toBe(true);

    const overSkillsAndTopics = onboardingSchema.safeParse({
      ...onboardingDefaultValues,
      role: 'mentee',
      name: 'John Doe',
      location: 'TWN',
      years_of_experience: '1_3',
      want_position: ['pos1'],
      want_skill: Array(11).fill('skill'),
      want_topic: Array(11).fill('topic'),
    });
    expect(overSkillsAndTopics.success).toBe(false);
    const paths = overSkillsAndTopics.error?.issues.map((i) => i.path[0]) ?? [];
    expect(paths).toEqual(expect.arrayContaining(['want_skill', 'want_topic']));
  });

  it('accepts valid Mentor single-page onboarding payload and reports granular errors for missing Mentor requirements (#836)', () => {
    const mentorPass = onboardingSchema.safeParse({
      ...onboardingDefaultValues,
      role: 'mentor',
      name: '林導師',
      avatar: 'https://s3.amazonaws.com/real-mentor.png',
      agreed_guidelines: true,
      location: 'TWN',
      years_of_experience: '3_5',
      industry: 'TECH',
      about: '十年資深後端架構師，專注分散式系統與職涯轉職指導。',
      have_topic: ['career'],
      have_skill: ['backend'],
      work_experiences: [
        {
          id: -1,
          job: 'Senior Staff Engineer',
          company: 'Acme Cloud',
          is_primary: true,
          job_period_start: '2020',
          job_period_end: 'Present',
          industry: 'TECH',
          job_location: 'TWN',
          description: '主導核心架構設計與工程團隊指導',
        },
      ],
      educations: [
        {
          id: -1,
          school: '國立臺灣大學',
          subject: '資訊工程學系',
          education_period_start: '2012',
          education_period_end: '2016',
        },
      ],
    });
    expect(mentorPass.success).toBe(true);

    const mentorBlocked = onboardingSchema.safeParse({
      ...onboardingDefaultValues,
      role: 'mentor',
      name: '林導師',
      avatar: 'default_1',
      agreed_guidelines: false,
      location: 'TWN',
      years_of_experience: '3_5',
      industry: '',
      about: '   ',
      have_topic: [],
      have_skill: [],
      work_experiences: [],
      educations: [],
    });
    expect(mentorBlocked.success).toBe(false);
    if (!mentorBlocked.success) {
      const paths = mentorBlocked.error.issues.map((i) => i.path.join('.'));
      expect(paths).toEqual(
        expect.arrayContaining([
          'agreed_guidelines',
          'avatarFile',
          'industry',
          'about',
          'have_topic',
          'have_skill',
          'work_experiences',
          'educations',
        ])
      );
    }
  });
});
