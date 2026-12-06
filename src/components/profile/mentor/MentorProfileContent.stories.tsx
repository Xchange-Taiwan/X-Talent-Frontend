import type { Meta, StoryObj } from '@storybook/nextjs';

import { resolveDisplaySocialLinks } from '@/components/profile/social-links/platformLabelMap';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import { resolveProfileIndustryHashtag } from '@/lib/profile/profileProjection';

import { MentorProfileContent } from './MentorProfileContent';

const meta: Meta<typeof MentorProfileContent> = {
  title: '業務模組元件/個人檔案(Profile)/MentorProfileContent',
  component: MentorProfileContent,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof MentorProfileContent>;

const sampleMentor: UserType = {
  user_id: 101,
  name: '陳怡君 (Jane Chen)',
  avatar: '',
  job_title: 'Senior Product Designer',
  company: 'XChange',
  is_mentor: true,
  about:
    '你好，我是怡君，目前在 XChange 擔任 Senior Product Designer，累積超過七年的數位產品設計經驗。\n\n從平面設計走向 UX 的過程中，我也曾經面對轉職的不確定與作品集整理的挑戰。',
  personal_statement: '歡迎帶著作品集或想聊的職涯問題來交流。',
  years_of_experience: '7~10 年',
  location: '臺灣',
  industry: '設計及創意相關業',
  want_position: [],
  want_skill: [],
  want_topic: [],
  have_topic: [
    { subject_group: 'portfolio', subject: '作品集檢視' },
    { subject_group: 'career', subject: '職涯規劃' },
  ],
  have_skill: [
    { subject_group: 'ux_research', subject: 'UX Research' },
    { subject_group: 'design_system', subject: '設計系統' },
  ],
  workExperiences: [
    {
      job: 'Senior Product Designer',
      company: 'XChange',
      job_period_start: '2021',
      job_period_end: '至今',
      industry: '設計及創意相關業',
      job_location: '臺灣',
      description: '負責產品設計系統與使用者研究，帶領設計團隊改善預約流程。',
      is_primary: true,
    },
  ],
  educations: [
    {
      subject: '視覺傳達設計學系',
      school: '國立雲林科技大學',
      education_period_start: '2012',
      education_period_end: '2016',
    },
  ],
  personalLinks: [
    { platform: 'linkedin', url: 'https://www.linkedin.com/in/example' },
    { platform: 'website', url: 'https://example.com' },
  ],
};

function renderMentor(mentor: UserType) {
  return (
    <div className="max-w-[720px] p-6">
      <MentorProfileContent
        userData={mentor}
        industryHashtag={resolveProfileIndustryHashtag(mentor)}
        personalLinks={resolveDisplaySocialLinks(mentor.personalLinks)}
      />
    </div>
  );
}

export const Filled: Story = {
  name: '完整簡介：關於我、服務與專長、經歷、個人連結（不顯示給導生的話）',
  render: () => renderMentor(sampleMentor),
};

/** 關於我 hidden: 服務與專長 is the first block, so no divider above it (#1009 Q8). */
export const WithoutAboutSection: Story = {
  name: '區塊分隔線：關於我隱藏時第一個區塊無分隔線（#1009 Q8）',
  render: () =>
    renderMentor({
      ...sampleMentor,
      about: '',
      industry: '',
      personal_statement: '',
    }),
};

/** Whitespace-only about: no empty 關於我 heading and no dangling divider. */
export const WhitespaceOnlyAbout: Story = {
  name: '關於我只有空白：不顯示空標題與多餘分隔線',
  render: () =>
    renderMentor({
      ...sampleMentor,
      about: '  \n\t  ',
      industry: '',
      personal_statement: '',
    }),
};

/**
 * 給導生的話 is not shown even when the mentor saved one (#1009 Q8, Evan
 * 12/05). The text stays in the data; 服務與專長 is the first visible block.
 */
export const SavedPersonalStatementHidden: Story = {
  name: '已填給導生的話：公開頁不顯示，也不併入關於我（#1009 Q8）',
  render: () =>
    renderMentor({
      ...sampleMentor,
      about: '',
      industry: '',
      personal_statement: '歡迎帶著作品集或想聊的職涯問題來交流。',
    }),
};
