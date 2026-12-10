import type { Meta, StoryObj } from '@storybook/nextjs';

import { OnboardingAvatarTrigger } from './OnboardingAvatarTrigger';

const meta: Meta<typeof OnboardingAvatarTrigger> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/OnboardingAvatarTrigger',
  component: OnboardingAvatarTrigger,
  tags: ['autodocs'],
  args: {
    src: '/avatars/default_2.webp',
    userName: '陳大明',
    hint: '可上傳照片，或點擊頭像選擇預設插畫。',
    onClick: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof OnboardingAvatarTrigger>;

/** 學員註冊第 1 步（#1015）：92px 頭像、個人頭像、編輯頭像膠囊與提示合為一顆按鈕。 */
export const Desktop: Story = {
  name: '桌機（92px 頭像）',
  render: (args) => (
    <div className="bg-background-white border-background-border box-border w-[928px] rounded-2xl border p-12">
      <OnboardingAvatarTrigger {...args} />
    </div>
  ),
};

/** 手機 390px：76px 頭像、卡片內容寬約 300px，膠囊不折行也不被擠壓。 */
export const Mobile390: Story = {
  name: '手機 390px（76px 頭像）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: (args) => (
    <div className="bg-background-white border-background-border box-border w-[350px] rounded-2xl border p-6">
      <OnboardingAvatarTrigger {...args} />
    </div>
  ),
};
