import type { Meta, StoryObj } from '@storybook/nextjs';
import { expect, fn, waitFor } from 'storybook/test';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import { MenteeWelcomeFlipCard } from './MenteeWelcomeFlipCard';

const meta: Meta<typeof MenteeWelcomeFlipCard> = {
  title: '業務模組元件/個人檔案(Profile)/MenteeWelcomeFlipCard',
  component: MenteeWelcomeFlipCard,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '學員小卡（#972 / #1004 / #998）。背面是「歡迎成為 / X-Talent 學員」，封面右下有翻面提示。正面只做摘要（Evan 12/12 採 Bonny 12/06 版）：頭像與姓名、有資料才顯示的「職稱 at 公司」、最多兩行的短自介（超出以 … 結尾）、只有一列的「想加強的技能」淺青標籤（放不下的以尾端 +N 表示，N 只算沒顯示的技能；單一標籤太長以省略號收尾，不擠走 +N）、地區・年資（只填一項就只顯示那項）。職位方向與主題不放在小卡。沒填的欄位整列收起，不顯示補填提示。卡片固定 320 × 490，資料多時不撐高，底部「編輯資料」照常可用。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof MenteeWelcomeFlipCard>;

const mentee: UserType = {
  user_id: 201,
  name: '陳大明 Alex Chen',
  avatar: 'default_3',
  job_title: 'Frontend Engineer',
  company: 'Startup Studio',
  about:
    '我是正在累積實務經驗的前端工程師，喜歡把想法做成可以使用的產品。目前正在整理作品集，也希望透過交流，更清楚自己下一步的職涯方向。',
  location: '台灣',
  years_of_experience: '1~3 年',
  workExperiences: [
    {
      job: 'Frontend Engineer',
      company: 'Startup Studio',
      job_period_start: '',
      job_period_end: '',
      industry: '',
      job_location: '',
      description: '',
      is_primary: true,
    },
  ],
  is_mentor: false,
  want_position: [
    { subject_group: 'fe', subject: '前端工程師' },
    { subject_group: 'fs', subject: '全端工程師' },
  ],
  want_skill: [
    { subject_group: 'react', subject: 'React' },
    { subject_group: 'ts', subject: 'TypeScript' },
    { subject_group: 'next', subject: 'Next.js' },
    { subject_group: 'figma', subject: 'Figma' },
    { subject_group: 'ux', subject: '使用者研究' },
  ],
  want_topic: [
    { subject_group: 'resume', subject: '履歷健檢' },
    { subject_group: 'interview', subject: '模擬面試' },
  ],
  have_skill: [],
  have_topic: [],
};

const MOBILE_390 = {
  globals: { viewport: { value: 'mobile390', isRotated: false } },
} as const;

/** Intro, one skill row ending in 「+3」, and 地區・年資 (the 12/06 prototype). */
export const FrontFace: Story = {
  args: { userData: mentee, playIntro: false, onEditProfile: fn() },
  // The 「+N」 chip is a centred ~28px pill, not stretched to the 36px tags.
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const chip = canvasElement.querySelector<HTMLElement>(
        '[data-testid="welcome-card-more"]'
      );
      const tag =
        canvasElement.querySelector<HTMLElement>('[data-welcome-tag]');
      expect(chip).not.toBeNull();
      expect(chip!.offsetHeight).toBeLessThan(tag!.offsetHeight);
    });
  },
};

export const FrontFaceMobile390: Story = {
  name: '正面（390px）',
  ...MOBILE_390,
  args: { userData: mentee, playIntro: false, onEditProfile: fn() },
};

export const BackFace: Story = {
  args: { userData: mentee, defaultFlipped: true },
};

/** Production behaviour: back face for ~0.5s, then a 0.55s flip to the front. */
export const WithIntro: Story = { args: { userData: mentee } };

export const ManySkills: Story = {
  name: '技能很多，只放一列，其餘以 +N 表示',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: {
      ...mentee,
      want_skill: [
        'React',
        'TypeScript',
        'Next.js',
        '軟體測試',
        '效能優化',
        'Figma',
        '使用者研究',
        'Node.js',
        'GraphQL',
        'Docker',
        'Kubernetes',
        'System Design',
      ].map((subject, i) => ({ subject_group: `skill-${i}`, subject })),
    },
  },
};

export const ManySkillsMobile390: Story = {
  name: '技能很多（390px）',
  ...MOBILE_390,
  args: { ...ManySkills.args },
};

/** One very long skill truncates with an ellipsis and keeps 「+N」 beside it. */
export const LongSkillTag: Story = {
  name: '單一標籤太長，以省略號收尾並保留 +N',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: {
      ...mentee,
      want_skill: [
        {
          subject_group: 'long',
          subject:
            'React Server Components 與 Next.js App Router 的資料流設計與效能調校',
        },
        { subject_group: 'ts', subject: 'TypeScript' },
        { subject_group: 'next', subject: 'Next.js' },
        { subject_group: 'figma', subject: 'Figma' },
        { subject_group: 'ux', subject: '使用者研究' },
        { subject_group: 'perf', subject: '效能優化' },
      ],
    },
  },
};

export const LongSkillTagMobile390: Story = {
  name: '單一標籤太長（390px）',
  ...MOBILE_390,
  args: { ...LongSkillTag.args },
};

/** Only the name: every other row collapses, no fill-in hint, footer stays. */
export const MinimalNameOnly: Story = {
  name: '資料很少（只有姓名）',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: {
      ...mentee,
      avatar: '',
      job_title: '',
      company: '',
      about: '',
      location: '',
      years_of_experience: '',
      workExperiences: [],
      want_position: [],
      want_skill: [],
      want_topic: [],
    },
  },
};

export const MinimalNameOnlyMobile390: Story = {
  name: '資料很少（390px）',
  ...MOBILE_390,
  args: { ...MinimalNameOnly.args },
};

export const WithAboutLocationYears: Story = {
  name: '有自介、地區與年資（無技能）',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: { ...mentee, want_skill: [] },
  },
};

export const OnlyLocation: Story = {
  name: '只填地區',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: {
      ...mentee,
      years_of_experience: '',
      workExperiences: [],
      job_title: '',
      company: '',
    },
  },
};

export const OnlyYears: Story = {
  name: '只填年資',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: { ...mentee, location: '' },
  },
};

export const LongName: Story = {
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: { ...mentee, name: '陳大明亞歷山大安東尼Christopher' },
  },
};

/** Fixed 490px with everything long: name, role, company, intro, skills, location. */
export const LongContentTruncated: Story = {
  name: '長內容截斷（固定 490 高）',
  args: {
    playIntro: false,
    onEditProfile: fn(),
    userData: {
      ...mentee,
      name: '陳大明亞歷山大安東尼Christopher Wellington',
      about:
        '我是正在累積實務經驗的前端工程師，喜歡把想法做成可以使用的產品。目前正在整理作品集，也希望透過交流，更清楚自己下一步的職涯方向。'.repeat(
          3
        ),
      location: 'United Kingdom of Great Britain and Northern Ireland',
      workExperiences: [
        {
          ...mentee.workExperiences![0],
          job: 'Junior Full-Stack Web Developer and Technical Support Specialist',
          company: 'Startup Studio International Digital Solutions Limited',
        },
      ],
      want_skill: [
        { subject_group: 'react', subject: 'React Server Components' },
        { subject_group: 'ts', subject: 'TypeScript' },
        { subject_group: 'next', subject: 'Next.js App Router' },
        { subject_group: 'test', subject: '軟體測試' },
      ],
    },
  },
};
