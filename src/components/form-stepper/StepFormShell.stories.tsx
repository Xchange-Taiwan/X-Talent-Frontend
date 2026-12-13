import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';

import { MENTEE_ONBOARDING_STEPS } from '@/components/onboarding/menteeOnboardingSteps';
import { MENTOR_ONBOARDING_STEPS } from '@/components/profile/mentor-onboarding/mentorOnboardingSteps';

import { StepFormShell } from './StepFormShell';

// The real onboarding step lists (names, captions, icons: Bonny's 12/09
// prototypes, #1015), so the stories can't drift from the wizards.
const steps = MENTOR_ONBOARDING_STEPS;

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

/**
 * 卡片寬 928px（所有步驟一致）、內容欄 672px、進度條為帶步驟名稱的編號列
 * （卡片寬 >= 768px）。換步動畫是整頁 140ms 淡入（55% → 100%），系統設定
 * 減少動態時不播（#1015）。
 */
export const Desktop1280: Story = {
  name: '桌機 1280px：編號進度列、928px 卡片（#1015）',
  parameters: { viewport: { defaultViewport: 'desktop' } },
  render: () => (
    <div className="mx-auto w-[1280px]">
      <Interactive initialIndex={1} />
    </div>
  ),
};

/** 卡片寬 < 768px：進度條為「圖示＋簡短名稱＋ n / N」加 4px 細段（#1015）。 */
export const Mobile390: Story = {
  name: '手機 390px：細段進度條',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <Interactive initialIndex={1} />
    </div>
  ),
};

/**
 * 內容很長時按下一步／上一步：畫面捲回卡片上緣（含進度條），停在固定導覽列
 * 下方 16px；卡片上緣本來就看得到時不捲動（#1003）。上方的條模擬網站的
 * 固定導覽列，高度與頁面上方留白都用 `--header-height`（和 Header.tsx、
 * layout.tsx 同一個來源）。
 */
export const LongContentBelowFixedHeader: Story = {
  name: '長內容換頁：卡片上緣不被導覽列蓋住（#1003）',
  render: () => <LongContent />,
};

function LongContent() {
  const [index, setIndex] = useState(1);
  return (
    <div className="bg-background-bottom min-h-screen pt-[var(--header-height)]">
      <div className="bg-light border-background-border fixed inset-x-0 top-0 z-50 flex h-[var(--header-height)] items-center border-b px-5 text-sm">
        固定導覽列（--header-height）
      </div>
      <StepFormShell
        steps={steps}
        currentIndex={index}
        greeting="Hi Jack"
        onPrev={() => setIndex((i) => Math.max(0, i - 1))}
        onNext={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
      >
        <div className="border-background-border text-text-tertiary flex h-[1400px] items-end justify-center rounded-xl border border-dashed p-8 text-sm">
          第 {index + 1} 步的長內容（捲到最下面按下一步）
        </div>
      </StepFormShell>
    </div>
  );
}

export const WithoutPrev: Story = {
  name: '第 1 步不顯示上一步（註冊新手引導）',
  render: () => (
    <div className="bg-background-bottom min-h-screen">
      <StepFormShell
        steps={MENTEE_ONBOARDING_STEPS}
        currentIndex={0}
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
