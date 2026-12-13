import type { Meta, StoryObj } from '@storybook/nextjs';

import { MENTEE_ONBOARDING_STEPS } from '@/components/onboarding/menteeOnboardingSteps';
import { MENTOR_ONBOARDING_STEPS } from '@/components/profile/mentor-onboarding/mentorOnboardingSteps';

import { StepProgress } from './StepProgress';

const meta: Meta<typeof StepProgress> = {
  title: '基礎元件/表單/StepProgress',
  component: StepProgress,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof StepProgress>;

/**
 * StepProgress 以所在容器（卡片）內容寬度切換，不是視窗寬度：
 * 內容寬 >= 48rem 為編號步驟列，否則為「圖示＋名稱＋ n / N」加 4px 細段（#1015）。
 * 這裡用與 StepFormShell 同樣的 `@container` 卡片當外框。
 */
function CardFrame({
  width,
  children,
}: {
  width: number;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{ width }}
      className="bg-background-white border-background-border shadow-onboarding-card @container box-border rounded-2xl border px-[clamp(24px,5.5vw,48px)] pb-6"
    >
      {children}
    </div>
  );
}

export const Mentor6StepsDesktop: Story = {
  name: '導師 6 步（桌機 928px，第 3 步）',
  render: () => (
    <CardFrame width={928}>
      <StepProgress steps={MENTOR_ONBOARDING_STEPS} currentIndex={2} />
    </CardFrame>
  ),
};

export const Mentor6StepsMobile390: Story = {
  name: '導師 6 步（手機 390px，第 3 步）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <CardFrame width={350}>
      <StepProgress steps={MENTOR_ONBOARDING_STEPS} currentIndex={2} />
    </CardFrame>
  ),
};

export const Mentee4StepsDesktop: Story = {
  name: '學員 4 步（桌機 928px，第 2 步）',
  render: () => (
    <CardFrame width={928}>
      <StepProgress steps={MENTEE_ONBOARDING_STEPS} currentIndex={1} />
    </CardFrame>
  ),
};

export const Mentee4StepsMobile390: Story = {
  name: '學員 4 步（手機 390px，第 2 步）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <CardFrame width={350}>
      <StepProgress steps={MENTEE_ONBOARDING_STEPS} currentIndex={1} />
    </CardFrame>
  ),
};
