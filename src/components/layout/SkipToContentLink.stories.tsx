import type { Meta, StoryObj } from '@storybook/nextjs';

import { SkipToContentLink } from './SkipToContentLink';

const meta: Meta<typeof SkipToContentLink> = {
  title: '版面元件/Layout/SkipToContentLink',
  component: SkipToContentLink,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '「跳至主要內容」：平常隱藏，按 Tab 第一個取得焦點時出現在左上角。底色、圓角與單圈無 offset 的 brand-700 焦點框都來自共用主要按鈕（#1010）。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof SkipToContentLink>;

/** 在預覽區按一下 Tab 就會看到連結。 */
export const Default: Story = {
  render: () => (
    <div className="p-8">
      <SkipToContentLink />
      <main id="main-content" className="text-text-secondary mt-24 text-sm">
        主要內容（按 Tab 讓「跳至主要內容」出現）
      </main>
    </div>
  ),
};
