import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';

import { PROFILE_EDIT_FIELD_HEADER_CLASSES } from './editorLayout';
import { RequiredIndicator } from './RequiredIndicator';
import { Section, SectionAddButton, SectionEmptyHint } from './Section';

const meta: Meta<typeof Section> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/Section',
  component: Section,
  tags: ['autodocs'],
  args: {
    title: '個人基本資料',
    required: false,
  },
};

export default meta;

type Story = StoryObj<typeof Section>;

export const Default: Story = {
  render: (args) => (
    <Section {...args}>
      <div className="border-background-border space-y-4 rounded-lg border p-4">
        <p className="text-text-secondary text-sm">
          這是 Section 元件的內容區域。你可以在這裡放置各種表單欄位或區塊元件。
        </p>
      </div>
    </Section>
  ),
};

export const Required: Story = {
  args: {
    title: '必填區塊 (例如：姓名、信箱)',
    required: true,
  },
  render: (args) => (
    <Section {...args}>
      <div className="border-background-border space-y-4 rounded-lg border p-4">
        <p className="text-text-secondary text-sm">
          當 <code>required=true</code> 時，標題左側會自動顯示由{' '}
          <code>RequiredIndicator</code> 渲染的紅色星號 <code>*</code>。
        </p>
      </div>
    </Section>
  ),
};

export const CardVariant: Story = {
  name: 'Mentee 原地編輯卡片樣式 (variant="card")',
  args: {
    title: '工作經驗',
    subtitle: '勾選的那筆會顯示在頁面標題',
    variant: 'card',
  },
  render: (args) => (
    <Section {...args}>
      <p className="text-text-secondary text-sm">卡片內容區域</p>
    </Section>
  ),
};

/**
 * `headerClassName` widens the title-to-field gap of one inline section.
 * The profile editor uses it for 地區 / 經驗 / 產業 (12px mobile, 16px desktop,
 * Design Hub `.xt-field-heading`); 姓名 and other pages keep 8px (#1007).
 */
export const InlineHeaderSpacing: Story = {
  name: '行內欄位標題間距：預設 8px vs 編輯頁 12/16px（headerClassName, #1007）',
  render: () => (
    <div className="grid max-w-[720px] grid-cols-1 gap-6 sm:grid-cols-2">
      <Section id="story-name" variant="inline" title="姓名（預設 mb-2）">
        <div className="border-background-border h-11 rounded-lg border" />
      </Section>
      <Section
        id="story-location"
        variant="inline"
        title="地區（mb-3 sm:mb-4）"
        titleClassName="font-semibold"
        headerClassName={PROFILE_EDIT_FIELD_HEADER_CLASSES}
      >
        <div className="border-background-border h-11 rounded-lg border" />
      </Section>
    </div>
  ),
};

export const OptionAOptional: Story = {
  name: '方案 A 非必填區塊：編輯頁不標「選填」(variant="option-a", optional, #1009 Q12)',
  args: {
    title: '個人連結',
    optional: true,
    variant: 'option-a',
  },
  render: (args) => (
    <Section {...args}>
      <p className="text-text-secondary text-sm">
        個人資料編輯頁只在必填欄位標紅色 <code>*</code>，非必填不加「選填」。
      </p>
    </Section>
  ),
};

export const OptionAOptionalStacked: Story = {
  name: '方案 A 選填區塊：多步驟頁保留「選填」(stacked, optional)',
  args: {
    title: '個人連結',
    optional: true,
    variant: 'option-a',
  },
  render: (args) => (
    <SectionLayoutProvider value={{ stacked: true }}>
      <Section {...args}>
        <p className="text-text-secondary text-sm">個人連結輸入列區域</p>
      </Section>
    </SectionLayoutProvider>
  ),
};

export const RequiredIndicatorDemo: Story = {
  name: 'RequiredIndicator 獨立展示',
  render: () => (
    <div className="border-background-border bg-background-white space-y-6 rounded-lg border p-6">
      <h3 className="border-b pb-2 text-lg font-bold">
        RequiredIndicator 元件功能示範
      </h3>
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <span className="w-48 text-sm font-semibold">
            顯示必填指示器 (show=true):
          </span>
          <span className="text-lg">
            <RequiredIndicator show={true} />
            必填欄位
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="w-48 text-sm font-semibold">
            隱藏必填指示器 (show=false):
          </span>
          <span className="text-lg">
            <RequiredIndicator show={false} />
            非必填欄位
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="w-48 text-sm font-semibold">
            預設狀態 (不帶參數):
          </span>
          <span className="text-lg">
            <RequiredIndicator />
            預設必填
          </span>
        </div>
      </div>
    </div>
  ),
};

export const StackedInsideStepForm: Story = {
  name: '多步驟表單內堆疊排列 (#992)',
  render: () => (
    <div className="max-w-[680px] space-y-6">
      <SectionLayoutProvider
        value={{ stacked: true, hiddenTitles: ['工作經驗'] }}
      >
        <Section
          variant="option-a"
          title="我能提供的服務"
          required
          subtitle="至少選擇 1 項，最多 10 項。"
        >
          <div className="border-background-border text-text-tertiary rounded-lg border p-4 text-sm">
            標題在上、欄位在下，沒有上方分隔線。
          </div>
        </Section>
        <Section
          variant="option-a"
          title="工作經驗"
          required
          subtitle="與步驟標題相同的區塊標題會隱藏，只保留說明文字。"
        >
          <div className="border-background-border text-text-tertiary rounded-lg border p-4 text-sm">
            工作經驗欄位
          </div>
        </Section>
      </SectionLayoutProvider>
    </div>
  ),
};

export const RequiredIndicatorSuffix: Story = {
  name: 'RequiredIndicator 後置星號（編輯頁姓名、學員第 4 步）',
  render: () => (
    <p className="text-text-primary text-sm font-bold">
      姓名
      <RequiredIndicator position="suffix" />
    </p>
  ),
};

export const AddButtonAndEmptyHint: Story = {
  name: '新增鈕與空狀態提示：單頁 vs 多步驟（#992）',
  render: () => (
    <div className="grid max-w-[720px] gap-10">
      <div className="space-y-2">
        <p className="text-text-tertiary text-xs">個人資料編輯頁（預設）</p>
        <SectionEmptyHint show>請新增至少一項工作經歷</SectionEmptyHint>
        <SectionAddButton onClick={() => {}}>新增工作經驗</SectionAddButton>
      </div>
      <div className="space-y-2">
        <p className="text-text-tertiary text-xs">多步驟精靈內（stacked）</p>
        <SectionLayoutProvider value={{ stacked: true }}>
          <SectionEmptyHint show>請新增至少一項工作經歷</SectionEmptyHint>
          <SectionAddButton onClick={() => {}}>新增工作經驗</SectionAddButton>
        </SectionLayoutProvider>
      </div>
    </div>
  ),
};
