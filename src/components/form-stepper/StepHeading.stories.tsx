import type { Meta, StoryObj } from '@storybook/nextjs';
import type { ReactNode } from 'react';

import { StepHeading } from './StepHeading';

const meta: Meta<typeof StepHeading> = {
  title: '基礎元件/表單/StepHeading',
  component: StepHeading,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof StepHeading>;

/**
 * 模擬 StepFormShell 的卡片：`@container` 讓標題依卡片寬度（>= 48rem）切換字級；
 * 內容欄最寬 42rem。手機 390px 的卡片內容寬是 301px（卡片 350px、左右內縮各 24px）。
 */
function CardFrame({
  width,
  children,
}: {
  width: number;
  children: ReactNode;
}) {
  return (
    <div
      className="bg-background-white border-background-border @container m-4 border p-6"
      style={{ width, maxWidth: 'calc(100vw - 2rem)' }}
    >
      <div className="mx-auto max-w-2xl">{children}</div>
    </div>
  );
}

const Counter = ({ children }: { children: ReactNode }) => (
  <span className="text-text-tertiary shrink-0 text-xs leading-[18px] tabular-nums">
    {children}
  </span>
);

/** 只有標題：靠左，22px（卡片 >= 768px 時 28px），500 字重。 */
export const TitleOnly: Story = {
  name: '只有標題',
  render: () => (
    <CardFrame width={928}>
      <StepHeading title="服務與專長" />
    </CardFrame>
  ),
};

/** 學員第 3 步：標題＋紅色 *＋後面的「已選 N / 10」＋副標「可複選」（#1021）。 */
export const RequiredCounterSubtitle: Story = {
  name: '必填 * ＋計數＋副標題（學員第 3 步）',
  render: () => (
    <CardFrame width={928}>
      <StepHeading
        title="你想探索什麼職位？"
        required
        subtitle="可複選"
        aside={<Counter>已選 3 / 10</Counter>}
      />
    </CardFrame>
  ),
};

/** 標題太長：標題在自己的方塊內換行，計數仍留在第一行右側，不掉到標題下面。 */
export const LongTitleWraps: Story = {
  name: '標題很長：標題換行、計數不掉行',
  render: () => (
    <CardFrame width={420}>
      <StepHeading
        title="你想先從哪一個職位開始探索，也想順便了解哪些相關的職涯方向？"
        required
        subtitle="可複選"
        aside={<Counter>已選 10 / 10</Counter>}
      />
    </CardFrame>
  ),
};

/**
 * 手機 390px：卡片內容寬 301px。原型的標題 207px ＋ 8px 間距 ＋ 計數 57px
 * 剛好一行（共 272px），「已選 N / 10」要和標題在同一行（#1021）。
 */
export const Mobile390: Story = {
  name: '手機 390px：計數與標題同一行（#1021）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <CardFrame width={350}>
      <StepHeading
        title="你想探索什麼職位？"
        required
        subtitle="可複選"
        aside={<Counter>已選 0 / 10</Counter>}
      />
    </CardFrame>
  ),
};
