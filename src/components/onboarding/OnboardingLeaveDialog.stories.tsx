import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

import { OnboardingLeaveDialog } from './OnboardingLeaveDialog';

const meta: Meta<typeof OnboardingLeaveDialog> = {
  title: '業務模組元件/新手引導(Onboarding)/OnboardingLeaveDialog',
  component: OnboardingLeaveDialog,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { open: true, onStay: () => {}, onLeave: () => {} },
};

export default meta;
type Story = StoryObj<typeof OnboardingLeaveDialog>;

/**
 * 離開資料建立（Bonny 原型，學員與導師共用，#1022）：桌機 440px 寬、16px 圓角；
 * 「繼續填寫」（外框）與「離開」（主按鈕）靠右，右上有 ×。
 * 繼續填寫、× 與 Esc 都是留在原頁。
 */
export const Open: Story = {
  name: '開啟（桌機）',
};

export const OpenMobile390: Story = {
  name: '開啟（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
};

function Interactive() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState('尚未操作');
  return (
    <div className="p-8">
      <Button type="button" onClick={() => setOpen(true)}>
        開啟提示
      </Button>
      <p className="text-text-secondary mt-4 text-sm">結果：{last}</p>
      <OnboardingLeaveDialog
        open={open}
        onStay={() => {
          setOpen(false);
          setLast('繼續填寫（留在原頁）');
        }}
        onLeave={() => {
          setOpen(false);
          setLast('離開（前往連結）');
        }}
      />
    </div>
  );
}

export const InteractiveKeyboard: Story = {
  name: '互動：鍵盤與焦點框',
  args: { open: false },
  render: () => <Interactive />,
};
