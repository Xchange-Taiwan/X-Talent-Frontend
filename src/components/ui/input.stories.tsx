import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { Input } from './input';

const meta: Meta<typeof Input> = {
  title: '基礎/原子元件/Input',
  component: Input,
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['text', 'password', 'email', 'number', 'file'],
      description: '原生輸入框的 type 屬性',
    },
    disabled: {
      control: 'boolean',
      description: '輸入框是否已被禁用',
    },
    readOnly: {
      control: 'boolean',
      description: '輸入框是否為唯讀',
    },
    placeholder: {
      control: 'text',
      description: '輸入框的預設提示文字 (placeholder)',
    },
  },
  args: {
    type: 'text',
    disabled: false,
    readOnly: false,
    placeholder: '請輸入內容...',
  },
};

export default meta;
type Story = StoryObj<typeof Input>;

// 1. Basic Interactive Demo
export const Default: Story = {
  args: {
    placeholder: '請在此輸入文字...',
  },
};

// 2. Different Input Types Comparison
export const InputTypes: Story = {
  render: (args: React.ComponentProps<typeof Input>) => (
    <div className="flex max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="text-input" className="text-sm font-medium">
          純文字輸入 (Text)
        </label>
        <Input
          {...args}
          id="text-input"
          type="text"
          autoComplete="name"
          placeholder="請輸入姓名"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email-input" className="text-sm font-medium">
          電子信箱 (Email)
        </label>
        <Input
          {...args}
          id="email-input"
          type="email"
          placeholder="example@xchange.tw"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password-input" className="text-sm font-medium">
          密碼欄位 (Password)
        </label>
        <Input
          {...args}
          id="password-input"
          type="password"
          placeholder="請輸入密碼"
          defaultValue="supersecret123"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="number-input" className="text-sm font-medium">
          數字欄位 (Number)
        </label>
        <Input {...args} id="number-input" type="number" placeholder="25" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="file-input" className="text-sm font-medium">
          檔案上傳 (File)
        </label>
        <Input {...args} id="file-input" type="file" />
      </div>
    </div>
  ),
};

// 3. Native Disabled & ReadOnly States
export const SpecialStates: Story = {
  render: (args: React.ComponentProps<typeof Input>) => (
    <div className="flex max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="disabled-input" className="text-sm font-medium">
          禁用狀態 (Disabled)
        </label>
        <Input
          {...args}
          id="disabled-input"
          disabled
          placeholder="已被禁用的輸入框"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="readonly-input" className="text-sm font-medium">
          唯讀狀態 (Read-Only)
        </label>
        <Input
          {...args}
          id="readonly-input"
          readOnly
          defaultValue="這是唯讀的內容，不可修改"
        />
      </div>
    </div>
  ),
};

// 4. Shared field spec (Bonny 12/02 Q10, X-Tracker #1010)
/**
 * 表單共用輸入框：16px 圓角、`#76808F` 框線、`#474D57` 字色；桌機高 44px、字級 14px，
 * 手機（< 768px）高 48px、字級 16px。鍵盤焦點是一圈 2px 深青綠（brand-700）框，
 * 沒有白色 offset；驗證失敗外框變紅（hover 也維持紅色）。
 *
 * 字距規則：中文介面文字 5%（0.05em）；英文、姓名、Email、URL 保持正常字距。
 * 元件會依 `type`（email / url / tel / password / number）、`inputMode`
 * 與 `autoComplete`（name / email / url…）自動判斷；其他全英文欄位可傳 `tracking="normal"`。
 *
 * 「焦點」一列用同樣的 ring class 靜態呈現；在 Storybook 按 Tab 也能看到真正的焦點框。
 */
export const FieldSpec: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4">
      {[
        {
          label: '一般（中文，字距 5%）',
          props: { defaultValue: '前端工程師' },
        },
        {
          label: '焦點（靜態示意）',
          props: {
            defaultValue: '產品設計',
            className: 'ring-brand-700 ring-2 ring-offset-0',
          },
        },
        {
          label: '驗證失敗',
          props: {
            defaultValue: '',
            'aria-invalid': true,
            placeholder: '必填',
          },
        },
        {
          label: '停用',
          props: { defaultValue: '無法修改', disabled: true },
        },
        {
          label: '姓名（autoComplete="name"，正常字距）',
          props: { defaultValue: 'Bonny Chen', autoComplete: 'name' },
        },
        {
          label: 'Email（type="email"，正常字距）',
          props: { defaultValue: 'bonny@xchange.tw', type: 'email' },
        },
        {
          label: 'URL（inputMode="url"，正常字距）',
          props: {
            defaultValue: 'https://www.linkedin.com/in/bonny',
            inputMode: 'url' as const,
          },
        },
      ].map(({ label, props }) => (
        <label key={label} className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{label}</span>
          <Input {...props} />
        </label>
      ))}
    </div>
  ),
};
