import type { Meta, StoryObj } from '@storybook/nextjs';

import type { UserType } from '@/hooks/user/user-data/useUserData';

import { MenteeWelcomeFlipCard } from './MentorWelcomeFlipCard';

const meta: Meta<typeof MenteeWelcomeFlipCard> = {
  title: '業務模組元件/個人檔案(Profile)/MenteeWelcomeFlipCard',
  component: MenteeWelcomeFlipCard,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof MenteeWelcomeFlipCard>;

const mentee: UserType = {
  user_id: 201,
  name: '陳大明 Alex Chen',
  avatar: 'default_3',
  job_title: 'Junior Web Developer',
  company: 'Startup Studio',
  workExperiences: [
    {
      job: 'Junior Web Developer',
      company: 'Startup Studio',
      job_period_start: '2022',
      job_period_end: 'now',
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
    { subject_group: 'be', subject: '後端工程師' },
  ],
  want_skill: [],
  want_topic: [],
  have_skill: [],
  have_topic: [],
};

export const FrontFace: Story = { args: { userData: mentee } };
export const BackFace: Story = {
  args: { userData: mentee, defaultFlipped: true },
};
export const WithoutExperienceOrInterests: Story = {
  args: {
    userData: {
      ...mentee,
      avatar: '',
      job_title: '',
      company: '',
      workExperiences: [],
      want_position: [],
    },
  },
};

export const LongName: Story = {
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 280 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    userData: { ...mentee, name: '陳大明亞歷山大安東尼Christopher' },
  },
};
