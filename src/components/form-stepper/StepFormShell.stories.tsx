import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';

import { MENTEE_ONBOARDING_STEPS } from '@/components/onboarding/menteeOnboardingSteps';
import { MENTOR_ONBOARDING_STEPS } from '@/components/profile/mentor-onboarding/mentorOnboardingSteps';
import { cn } from '@/lib/utils';

import { OnboardingStoryWrapper } from './OnboardingStoryWrapper';
import { StepFormShell, type StepFormShellAnalytics } from './StepFormShell';
import { StepHeading } from './StepHeading';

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
  tall = false,
  banner = false,
  showPrev = true,
  analytics,
}: {
  initialIndex?: number;
  isSubmitting?: boolean;
  /** Makes the placeholder fields 1400px high so the page has to scroll. */
  tall?: boolean;
  banner?: boolean;
  showPrev?: boolean;
  analytics?: StepFormShellAnalytics;
}) {
  const [index, setIndex] = useState(initialIndex);
  return (
    <OnboardingStoryWrapper banner={banner}>
      <StepFormShell
        steps={steps}
        currentIndex={index}
        greeting={index > 0 ? 'Hi Jack' : undefined}
        isSubmitting={isSubmitting}
        showPrev={showPrev}
        analytics={analytics}
        onPrev={() => setIndex((i) => Math.max(0, i - 1))}
        onNext={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
      >
        <div
          className={cn(
            'border-background-border text-text-tertiary flex items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm',
            tall && 'h-[1400px]'
          )}
        >
          第 {index + 1} 步的欄位
        </div>
      </StepFormShell>
    </OnboardingStoryWrapper>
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

/**
 * 傳入 `analytics` 後，上一步送 `onboarding_step_prev_click`、下一步／完成建立送
 * `onboarding_step_next_click`，帶當下的 `step`（從 1 起算，數字）與 `form_id`，
 * `button_location=onboarding`；按鈕 disabled 時不送（X-Tracker #1032）。
 * 外觀與中間步驟相同；表單識別由使用端傳入，共用元件不寫死。
 */
export const WithStepClickAnalytics: Story = {
  name: '中間步驟：上一步／下一步送 GA 點擊（#1032）',
  render: () => (
    <Interactive
      initialIndex={2}
      analytics={{ formId: 'mentor_onboarding', feature: 'onboarding' }}
    />
  ),
};

export const Submitting: Story = {
  name: '送出中',
  render: () => <Interactive initialIndex={5} isSubmitting />,
};

/**
 * 固定高度卡片（#1020，照 Bonny 原型）：每一步同高（1440×900 為 608px），在
 * 導覽列與頁尾之間垂直置中；進度列與分隔線在上、按鈕列與分隔線在下，
 * 上一步／下一步一起靠右（卡片寬 >= 768px）。卡片寬 928px、內容欄 672px，
 * 進度條為編號列。換步動畫是整頁 140ms 淡入，系統設定減少動態時不播（#1015）。
 */
export const Desktop1280: Story = {
  name: '桌機：固定高度卡片、垂直置中、按鈕列靠右（#1020）',
  parameters: { viewport: { defaultViewport: 'desktop' } },
  render: () => <Interactive initialIndex={1} />,
};

/**
 * 卡片寬 < 768px：進度條為「圖示＋簡短名稱＋ n / N」加 4px 細段；按鈕列
 * 上一步靠左、下一步靠右（#1015、#1020）。
 */
export const Mobile390: Story = {
  name: '手機 390px：細段進度條、固定高度卡片',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <Interactive initialIndex={1} />
    </div>
  ),
};

/**
 * 內容很長（#1020）：卡片高度不變，只有卡片中間的內容區捲動，進度條與
 * 上一步／下一步固定在卡片上下，一直看得到。原生捲軸在所有寬度都隱藏（不佔位），改畫原型的
 * 細捲軸：卡片右緣 24px 寬、5px 圓角軌道（#F5F5F5）與滑塊（#76808F，拖曳時 brand-700），
 * 內容放得下時不顯示（#1020）。
 */
export const LongContentScrollsInsideCard: Story = {
  name: '長內容：只在卡片內捲動，按鈕固定在卡片底部（#1020）',
  render: () => <Interactive initialIndex={3} tall />,
};

export const LongContentScrollsInsideCardMobile390: Story = {
  name: '長內容：手機 390px 卡片內捲動（#1020）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <Interactive initialIndex={3} tall />
    </div>
  ),
};

/**
 * 有公告橫幅時（`--banner-height`）：卡片在導覽列＋橫幅與頁尾之間置中，
 * 卡片高度另外扣掉橫幅，頁面仍是剛好一個螢幕高（#1003、#1020）。
 */
export const WithAnnouncementBanner: Story = {
  name: '有公告橫幅：卡片不被導覽列＋橫幅蓋住（#1003、#1020）',
  render: () => <Interactive initialIndex={1} banner />,
};

/**
 * 卡片內容區的邊緣：第 1 個與最後 1 個欄位的焦點框（2px）在內容區內留有
 * 16px 空間，左右也有與卡片相同的內縮，不會被捲動區裁切（#1020）。
 */
export const FocusRingNotClipped: Story = {
  name: '焦點框不被卡片內捲動區裁切（#1020）',
  render: () => <FocusRings />,
};

function FocusRings() {
  const [index, setIndex] = useState(1);
  return (
    <OnboardingStoryWrapper>
      <StepFormShell
        steps={steps}
        currentIndex={index}
        onPrev={() => setIndex((i) => Math.max(0, i - 1))}
        onNext={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
      >
        <input
          aria-label="第一個欄位"
          className="border-background-border focus-visible:ring-brand-700 h-12 w-full rounded-2xl border px-4 focus-visible:ring-2 focus-visible:outline-none"
        />
        <div className="h-[700px]" />
        <input
          aria-label="最後一個欄位"
          className="border-background-border focus-visible:ring-brand-700 h-12 w-full rounded-2xl border px-4 focus-visible:ring-2 focus-visible:outline-none"
        />
      </StepFormShell>
    </OnboardingStoryWrapper>
  );
}

/**
 * `heading` 欄位（#1021）：取代置中的「Hi 名字」與步驟標題，改放靠左的
 * `StepHeading`（必填 *、後面的計數、副標題）。換步時焦點仍會移到帶有
 * `data-step-heading` 的標題；沒有這個元素時開發環境會在 console 警告。
 */
export const HeadingSlot: Story = {
  name: 'heading 欄位：靠左標題＋計數（取代問候與標題，#1021）',
  render: () => <HeadingSlotDemo />,
};

export const HeadingSlotMobile390: Story = {
  name: 'heading 欄位：手機 390px 計數與標題同一行（#1021）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <HeadingSlotDemo />
    </div>
  ),
};

function HeadingSlotDemo() {
  const [index, setIndex] = useState(2);
  return (
    <OnboardingStoryWrapper>
      <StepFormShell
        steps={MENTEE_ONBOARDING_STEPS}
        currentIndex={index}
        greeting="Hi Jack（有 heading 時不顯示）"
        heading={
          <StepHeading
            title="你想探索什麼職位？"
            required
            subtitle="可複選"
            aside={
              <span className="text-text-tertiary shrink-0 text-xs leading-[18px] tabular-nums">
                已選 2 / 10
              </span>
            }
          />
        }
        onPrev={() => setIndex((i) => Math.max(0, i - 1))}
        onNext={() =>
          setIndex((i) => Math.min(MENTEE_ONBOARDING_STEPS.length - 1, i + 1))
        }
      >
        <div className="border-background-border text-text-tertiary rounded-xl border border-dashed p-8 text-center text-sm">
          第 {index + 1} 步的欄位
        </div>
      </StepFormShell>
    </OnboardingStoryWrapper>
  );
}

export const WithoutPrev: Story = {
  name: '第 1 步不顯示上一步（下一步靠右）',
  render: () => (
    <OnboardingStoryWrapper>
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
    </OnboardingStoryWrapper>
  ),
};
