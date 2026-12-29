import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';

import type { Category } from './category-multi-select';
import { CompactCategoryPicker } from './compact-category-picker';

const SAMPLE_CATEGORIES: Category[] = [
  {
    key: 'career',
    label: '求職技能發展',
    options: [
      { value: 'resume_check', label: '履歷健檢' },
      { value: 'portfolio_review', label: '作品集檢視' },
      { value: 'mock_interview', label: '模擬面試' },
    ],
  },
  {
    key: 'workplace',
    label: '職場實戰工作',
    options: [
      { value: 'career_planning', label: '職涯規劃' },
      { value: 'cross_team', label: '跨部門協作' },
    ],
  },
];

function ControlledDemo({
  initialValue,
  addLabel,
  maxSelected = 10,
  singleSelect = false,
  variant,
  invalid,
}: {
  initialValue: string[];
  addLabel: string;
  maxSelected?: number;
  singleSelect?: boolean;
  variant?: 'default' | 'editor' | 'onboarding';
  invalid?: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(initialValue);
  return (
    <div className="max-w-xl p-6">
      <CompactCategoryPicker
        categories={SAMPLE_CATEGORIES}
        value={selected}
        onChange={setSelected}
        addLabel={addLabel}
        maxSelected={maxSelected}
        singleSelect={singleSelect}
        searchPlaceholder="搜尋項目"
        variant={variant}
        invalid={invalid}
      />
    </div>
  );
}

const meta: Meta<typeof CompactCategoryPicker> = {
  title: 'UI/CompactCategoryPicker',
  component: CompactCategoryPicker,
};

export default meta;
type Story = StoryObj<typeof CompactCategoryPicker>;

export const SelectedServices: Story = {
  render: () => (
    <ControlledDemo
      initialValue={['resume_check', 'portfolio_review', 'career_planning']}
      addLabel="新增服務"
    />
  ),
};

export const EmptyState: Story = {
  render: () => <ControlledDemo initialValue={[]} addLabel="新增技能" />,
};

export const SingleSelectDirection: Story = {
  render: () => (
    <ControlledDemo
      initialValue={['career_planning']}
      addLabel="新增職位"
      maxSelected={1}
      singleSelect
    />
  ),
};

/**
 * Profile editor (#1007): 40px chips, 44px add button, count on its own row.
 * Deleting a chip with its × keeps keyboard focus in the picker (both
 * variants): the next chip's ×, else the previous one, else 新增.
 */
export const EditorVariant: Story = {
  name: '編輯頁樣式（editor）',
  render: () => (
    <ControlledDemo
      initialValue={['resume_check', 'portfolio_review']}
      addLabel="新增職位"
      variant="editor"
    />
  ),
};

const openAddButton = async ({
  canvasElement,
}: {
  canvasElement: HTMLElement;
}) => {
  Array.from(canvasElement.querySelectorAll('button'))
    .find((b) => b.textContent?.includes('新增'))
    ?.click();
};

/**
 * 新手引導，學員和導師共用（#1069）：桌機、平板置中，手機從底部展開。標題「選擇技能」加即時「已選 N / 10」、搜尋框、
 * 分組預設展開含每組計數、「完成」與右上 ×。選取立即套用，完成、× 、Esc 都只是關閉。
 */
export const DialogPresentation: Story = {
  name: '對話框選擇器（dialog，新手引導）',
  render: () => (
    <ControlledDemo
      initialValue={['resume_check']}
      addLabel="新增技能"
      variant="onboarding"
    />
  ),
  play: openAddButton,
};

export const DialogPresentationMobile390: Story = {
  name: '對話框選擇器（手機 390px，從底部展開）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <ControlledDemo
      initialValue={['resume_check']}
      addLabel="新增技能"
      variant="onboarding"
    />
  ),
  play: openAddButton,
};

export const DialogLimitReached: Story = {
  name: '對話框選擇器（已達上限）',
  render: () => (
    <ControlledDemo
      initialValue={['resume_check', 'portfolio_review']}
      addLabel="新增技能"
      maxSelected={2}
      variant="onboarding"
    />
  ),
  play: openAddButton,
};

/** 新手引導欄位：32px 標籤（手機 36px），44px 新增按鈕接在標籤後面，不顯示計數。 */
export const OnboardingVariant: Story = {
  name: '新手引導樣式（onboarding）',
  render: () => (
    <ControlledDemo
      initialValue={['resume_check', 'portfolio_review', 'career_planning']}
      addLabel="新增技能"
      variant="onboarding"
    />
  ),
};

/** 漏填時新增按鈕變紅；錯誤文字由欄位顯示。 */
export const OnboardingVariantInvalid: Story = {
  name: '新手引導樣式（漏填）',
  render: () => (
    <ControlledDemo
      initialValue={[]}
      addLabel="新增服務"
      variant="onboarding"
      invalid
    />
  ),
};
