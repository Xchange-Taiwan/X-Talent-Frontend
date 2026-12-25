import type { Meta, StoryObj } from '@storybook/nextjs';

import SearchBar from './search-bar';

/**
 * GA（X-Tracker #1039）：選填 `analyticsClick` 由使用端傳入識別值（導師池傳
 * `mentor_pool_search_submit`）。按「搜尋」或 Enter 各記一次；在輸入框內按住 Enter
 * 的自動連發與輸入法選字確認的 Enter 不計，搜尋按鈕依實際 click 次數記錄；不帶
 * 關鍵字，不影響搜尋行為。沒傳就不送。
 */
const meta: Meta<typeof SearchBar> = {
  title: '基礎/原子元件/SearchBar',
  component: SearchBar,
  tags: ['autodocs'],
  argTypes: {
    placeholder: {
      control: 'text',
      description: '搜尋列的預設提示文字 (placeholder)',
    },
  },
};

export default meta;
type Story = StoryObj<typeof SearchBar>;

// 1. Basic Interactive Demo
export const Default: Story = {
  args: {
    onSearch: async (query) => {
      alert(`正在搜尋: ${query}`);
    },
    placeholder: '搜尋想精進的領域、導師姓名或產業關鍵字...',
  },
};

/**
 * 搜尋中（#1010）：按「搜尋」後 3 秒才完成，期間按鈕是共用主要按鈕的 loading 狀態
 * （停用 + aria-busy，維持一般態淺青綠、顯示轉圈）。
 */
export const SlowSearch: Story = {
  args: {
    onSearch: () => new Promise((resolve) => setTimeout(resolve, 3000)),
    defaultValue: '前端工程師',
  },
};
