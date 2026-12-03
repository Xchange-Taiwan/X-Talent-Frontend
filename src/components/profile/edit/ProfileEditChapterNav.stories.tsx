import type { Meta, StoryObj } from '@storybook/nextjs';

import { ProfileEditChapterNav } from './ProfileEditChapterNav';

const meta: Meta<typeof ProfileEditChapterNav> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/ProfileEditChapterNav',
  component: ProfileEditChapterNav,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ProfileEditChapterNav>;

export const MentorChapters: Story = {
  args: {
    isMentor: true,
  },
};

export const MenteeChapters: Story = {
  args: {
    isMentor: false,
  },
};

export const ActiveExpertiseChapter: Story = {
  name: '指定選中章節 (服務與專長)',
  args: {
    isMentor: true,
    activeChapterId: 'mentor-expertise',
  },
};

/**
 * 390px strip with a chapter past the right edge active: the strip scrolls
 * itself horizontally so 個人連結 is fully visible (the page does not move).
 */
export const MobileActiveChapterScrolledIntoView: Story = {
  name: '390 橫向章節列：選中章節自動捲入視野',
  args: {
    isMentor: false,
    activeChapterId: 'links',
  },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};

/**
 * 390px strip, keyboard: 工作經驗 is active and 教育經歷 receives focus (as
 * with Tab). The strip scrolls itself so the focused chapter and its focus
 * ring are fully visible, never the page. `scrollMarginTopPx` is the editor's
 * top scroll margin that ProfileEditLayout passes in (164 = 70px header +
 * 91px strip + 3px air); the active-chapter area starts 8px below it.
 */
export const MobileFocusedChapterScrolledIntoView: Story = {
  name: '390 橫向章節列：Tab 聚焦的章節自動捲入視野',
  args: {
    isMentor: false,
    activeChapterId: 'work_experiences',
    scrollMarginTopPx: 164,
  },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    Array.from(canvasElement.querySelectorAll('button'))
      .find((button) => button.textContent === '教育經歷')
      ?.focus();
  },
};
