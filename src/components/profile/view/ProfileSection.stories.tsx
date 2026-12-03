import type { Meta, StoryObj } from '@storybook/nextjs';

import { ProfileBadgeSection } from './ProfileBadgeSection';
import { ProfileSection } from './ProfileSection';
import { createProfileSectionDividers } from './profileSectionStyles';

const meta: Meta<typeof ProfileSection> = {
  title: '業務模組元件/個人檔案(Profile)/View/ProfileSection',
  component: ProfileSection,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 688 }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ProfileSection>;

export const FirstBlock: Story = {
  name: '第一個區塊（無分隔線）',
  args: {
    title: '服務與專長',
    children: (
      <ProfileBadgeSection
        title="我能提供的服務"
        items={[
          { subject_group: 'cv', subject: '履歷健檢' },
          { subject_group: 'interview', subject: '模擬面試' },
        ]}
        tone="brand"
        subheading
      />
    ),
  },
};

/** Dividers only sit between rendered blocks (#1009 Q8). */
export const ConsecutiveBlocks: Story = {
  name: '連續區塊：第二個起加分隔線（#1009 Q8）',
  render: () => {
    const nextSpacing = createProfileSectionDividers();
    return (
      <div>
        <ProfileSection title="工作經驗" className={nextSpacing()}>
          <p className="text-text-secondary text-sm">
            Senior Engineer · XChange
          </p>
        </ProfileSection>
        <ProfileSection title="教育經歷" className={nextSpacing()}>
          <p className="text-text-secondary text-sm">
            國立臺灣大學 · 資訊工程學系
          </p>
        </ProfileSection>
      </div>
    );
  },
};
