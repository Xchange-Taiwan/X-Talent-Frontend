import type { Meta, StoryObj } from '@storybook/nextjs';

import { Textarea } from './textarea';

const meta: Meta<typeof Textarea> = {
  title: '基礎/原子元件/Textarea',
  component: Textarea,
  tags: ['autodocs'],
  argTypes: {
    disabled: {
      control: 'boolean',
      description: '文字輸入區域是否已被禁用',
    },
    placeholder: {
      control: 'text',
      description: '文字輸入區域的預設提示文字 (placeholder)',
    },
  },
  args: {
    disabled: false,
    placeholder: '請輸入內容...',
  },
};

export default meta;
type Story = StoryObj<typeof Textarea>;

// 1. Basic Interactive Demo
export const Default: Story = {
  args: {
    placeholder: '在此輸入您的自傳或專案描述...',
  },
};

// 2. Disabled Textarea
export const Disabled: Story = {
  args: {
    disabled: true,
    defaultValue: '這是已被禁用的文字輸入區域，不可修改。',
  },
};

// 3. Shared field spec (Bonny 12/02 Q10, X-Tracker #1010)
/**
 * 與 Input 共用：16px 圓角、`#76808F` 框線、`#474D57` 字色、手機 16px／桌機 14px 字，
 * 一圈 2px 深青綠焦點框（無白色 offset）、驗證失敗紅框。高度仍由 `rows` 決定，多行照常換行。
 * 中文內容字距 5%；全英文內容可傳 `tracking="normal"`。
 */
export const FieldSpec: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4">
      <Textarea
        rows={4}
        defaultValue={
          '我是一名正在累積產品設計經驗的設計師，\n想多了解使用者研究與跨部門合作。'
        }
      />
      <Textarea
        rows={3}
        className="ring-brand-700 ring-2 ring-offset-0"
        defaultValue="焦點（靜態示意）"
      />
      <Textarea rows={3} aria-invalid placeholder="驗證失敗：請填寫內容" />
      <Textarea
        rows={3}
        tracking="normal"
        defaultValue="English-only content keeps normal letter-spacing."
      />
    </div>
  ),
};
