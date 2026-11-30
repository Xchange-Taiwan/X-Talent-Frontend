import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';

import { StepFormShell } from './StepFormShell';

const steps = [
  { id: 'identity', title: '身分資料' },
  { id: 'basic', title: '基本資料' },
  { id: 'expertise', title: '服務與專長' },
  { id: 'work', title: '工作經驗' },
  { id: 'education', title: '教育經歷' },
  { id: 'links', title: '個人連結' },
];

const meta: Meta<typeof StepFormShell> = {
  title: '基礎元件/表單/StepFormShell',
  component: StepFormShell,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof StepFormShell>;

function Interactive({
  initialIndex = 0,
  isSubmitting = false,
}: {
  initialIndex?: number;
  isSubmitting?: boolean;
}) {
  const [index, setIndex] = useState(initialIndex);
  return (
    <div className="bg-background-bottom min-h-screen">
      <StepFormShell
        steps={steps}
        currentIndex={index}
        eyebrow="建立導師資料"
        greeting={index > 0 ? 'Hi Jack' : undefined}
        isSubmitting={isSubmitting}
        onPrev={() => setIndex((i) => Math.max(0, i - 1))}
        onNext={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
      >
        <div className="border-background-border text-text-tertiary rounded-xl border border-dashed p-8 text-center text-sm">
          第 {index + 1} 步的欄位
        </div>
      </StepFormShell>
    </div>
  );
}

export const FirstStep: Story = {
  name: '第 1 步（可點上一步／下一步切換）',
  render: () => <Interactive />,
};

export const MiddleStepWithGreeting: Story = {
  name: '中間步驟（含 Hi 問候）',
  render: () => <Interactive initialIndex={2} />,
};

export const LastStep: Story = {
  name: '最後一步（完成建立）',
  render: () => <Interactive initialIndex={5} />,
};

export const Submitting: Story = {
  name: '送出中',
  render: () => <Interactive initialIndex={5} isSubmitting />,
};

export const Mobile390: Story = {
  name: '手機 390px',
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <Interactive initialIndex={1} />
    </div>
  ),
};

export const WithoutPrev: Story = {
  name: '第 1 步不顯示上一步（註冊新手引導）',
  render: () => (
    <div className="bg-background-bottom min-h-screen">
      <StepFormShell
        steps={steps.slice(0, 4)}
        currentIndex={0}
        eyebrow="歡迎加入 X-Talent"
        showPrev={false}
        onPrev={() => {}}
        onNext={() => {}}
      >
        <div className="border-background-border text-text-tertiary rounded-xl border border-dashed p-8 text-center text-sm">
          第 1 步的欄位
        </div>
      </StepFormShell>
    </div>
  ),
};
