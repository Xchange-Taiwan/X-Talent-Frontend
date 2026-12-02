import type { Meta, StoryObj } from '@storybook/nextjs';
import { Loader2, Mail, Plus } from 'lucide-react';
import React from 'react';

import { Button } from './button';

const meta: Meta<typeof Button> = {
  title: '基礎/原子元件/Button',
  component: Button,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'destructive',
        'outline',
        'secondary',
        'ghost',
        'link',
      ],
      description: '按鈕的視覺樣式變體',
    },
    size: {
      control: 'select',
      options: ['default', 'sm', 'lg', 'icon'],
      description: '按鈕的大小',
    },
    shape: {
      control: 'select',
      options: ['default', 'pill'],
      description: '按鈕的形狀/邊角半徑',
    },
    disabled: {
      control: 'boolean',
      description: '按鈕是否已被禁用',
    },
    loading: {
      control: 'boolean',
      description:
        '送出／儲存中：停用並加上 aria-busy，主要按鈕維持深綠（#1010）',
    },
    asChild: {
      control: 'boolean',
      description: '將預設渲染的元素變更為作為子元件傳遞的元素',
    },
  },
  args: {
    variant: 'default',
    size: 'default',
    shape: 'default',
    disabled: false,
    children: '預約導師諮詢',
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

// 1. Basic Interactive Demo
export const Default: Story = {
  args: {
    children: '預約諮詢 (Book Session)',
  },
};

// 2. All Variants Comparison
export const AllVariants: Story = {
  render: (args: React.ComponentProps<typeof Button>) => (
    <div className="flex flex-wrap items-center gap-4">
      <Button {...args} variant="default">
        預約諮詢
      </Button>
      <Button {...args} variant="secondary">
        稍後再說
      </Button>
      <Button {...args} variant="outline">
        返回上頁
      </Button>
      <Button {...args} variant="destructive">
        取消預約
      </Button>
      <Button {...args} variant="ghost">
        略過設定
      </Button>
      <Button {...args} variant="link">
        查看更多
      </Button>
    </div>
  ),
};

// 3. All Sizes Comparison
export const AllSizes: Story = {
  render: (args: React.ComponentProps<typeof Button>) => (
    <div className="flex flex-wrap items-center gap-4">
      <Button {...args} size="sm">
        小尺寸 (sm)
      </Button>
      <Button {...args} size="default">
        預設尺寸 (default)
      </Button>
      <Button {...args} size="lg">
        大尺寸 (lg)
      </Button>
      <Button {...args} size="icon" aria-label="Add icon">
        <Plus className="size-4" />
      </Button>
    </div>
  ),
};

// 4. All Shapes Comparison
export const AllShapes: Story = {
  render: (args: React.ComponentProps<typeof Button>) => (
    <div className="flex flex-wrap items-center gap-4">
      <Button {...args} shape="default">
        預設 16px 圓角
      </Button>
      <Button {...args} shape="pill">
        圓角藥丸 (Pill)
      </Button>
    </div>
  ),
};

// 5. Disabled State
export const Disabled: Story = {
  render: (args: React.ComponentProps<typeof Button>) => (
    <div className="flex flex-wrap items-center gap-4">
      <Button {...args} disabled variant="default">
        預約諮詢 (禁用)
      </Button>
      <Button {...args} disabled variant="secondary">
        稍後再說 (禁用)
      </Button>
      <Button {...args} disabled variant="outline">
        返回上頁 (禁用)
      </Button>
      <Button {...args} disabled variant="destructive">
        取消預約 (禁用)
      </Button>
      <Button {...args} disabled variant="ghost">
        略過 (禁用)
      </Button>
      <Button {...args} disabled variant="link">
        查看 (禁用)
      </Button>
    </div>
  ),
};

// 6. Loading State: `loading` = disabled + aria-busy, keeps the dark primary (#1010)
export const Loading: Story = {
  args: {
    loading: true,
    children: (
      <>
        <Loader2 className="mr-2 size-4 animate-spin" />
        請稍候...
      </>
    ),
  },
};

// 7. Icon Combinations
export const WithIcon: Story = {
  render: (args: React.ComponentProps<typeof Button>) => (
    <div className="flex flex-wrap items-center gap-4">
      <Button {...args} variant="default">
        <Mail className="mr-2 size-4" />
        聯絡導師 (Contact)
      </Button>
      <Button {...args} variant="outline">
        <Plus className="mr-2 size-4" />
        申請加入導師庫
      </Button>
    </div>
  ),
};

// 8. Primary button spec (Bonny 12/02 Q1, X-Tracker #1010)
/**
 * 全站主要按鈕：深青綠 `#1A7A7A`（brand-700）底、白字 14px Regular、16px 圓角。
 * 一般款高 44px，大型款高 48px、字級 15px。
 *
 * 下方「滑入／按下／鍵盤焦點」是用同樣的 class 靜態呈現該狀態，方便一次比對：
 * 滑入 brand-800、按下 brand-900；鍵盤焦點是一圈 2px 的 ring（brand-500）
 * 直接貼在按鈕外，沒有白色 offset 雙圈。停用為淡青綠底白字（Design Hub
 * `--ds-action-disabled-bg`）；送出中（`loading`，即 disabled + `aria-busy`）維持深綠，讓「儲存中...」看得清楚。
 * 在 Storybook 裡按 Tab 也可以看到真正的焦點框。
 */
export const PrimaryStates: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {(['default', 'lg'] as const).map((size) => (
        <div key={size} className="flex flex-col gap-2">
          <p className="text-text-secondary text-sm">
            {size === 'default' ? '一般款 44px' : '大型款 48px'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Button size={size}>一般</Button>
            <Button size={size} className="bg-brand-800">
              滑入
            </Button>
            <Button size={size} className="bg-brand-900">
              按下
            </Button>
            <Button size={size} className="ring-ring ring-2 ring-offset-0">
              鍵盤焦點
            </Button>
            <Button size={size} disabled>
              停用
            </Button>
            <Button size={size} loading>
              <Loader2 className="mr-2 size-4 animate-spin" />
              儲存中...
            </Button>
          </div>
        </div>
      ))}
    </div>
  ),
};

// 9. Primary button on a grey surface (focus ring must stay single)
export const PrimaryFocusOnGreySurface: Story = {
  render: () => (
    <div className="bg-background-bottom flex flex-wrap items-center gap-4 rounded-2xl p-6">
      <Button className="ring-ring ring-2 ring-offset-0">鍵盤焦點</Button>
      <Button variant="outline">外框按鈕（不變）</Button>
    </div>
  ),
};

/**
 * 每個變體的鍵盤焦點（#1010 視覺閘門）：一圈 2px 的 ring（brand-500）直接貼在按鈕外，
 * 沒有白色 offset 雙圈。上排是靜態示意（同樣的 class），下排在 Storybook 裡按 Tab 看真正的焦點框；
 * 灰底那一排確認焦點框在 background-bottom 上也看得到。
 */
export const VariantFocusRings: Story = {
  render: () => {
    const variants = [
      ['default', '主要'],
      ['outline', '外框'],
      ['secondary', '次要'],
      ['ghost', 'Ghost'],
      ['destructive', '刪除'],
      ['link', '連結'],
    ] as const;
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          {variants.map(([variant, label]) => (
            <Button
              key={variant}
              variant={variant}
              className="ring-ring ring-2 ring-offset-0"
            >
              {label}（焦點示意）
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {variants.map(([variant, label]) => (
            <Button key={variant} variant={variant}>
              {label}
            </Button>
          ))}
        </div>
        <div className="bg-background-bottom flex flex-wrap items-center gap-4 rounded-2xl p-4">
          {variants.map(([variant, label]) => (
            <Button key={variant} variant={variant}>
              {label}（灰底）
            </Button>
          ))}
        </div>
      </div>
    );
  },
};
