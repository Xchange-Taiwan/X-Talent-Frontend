import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';

import { fullPositionCategories as fullCatalog } from '@/test/fixtures/positionCategories';
import type { Category } from '@/types/category';

import { InlineCategoryChecklist } from './inline-category-checklist';

const meta: Meta<typeof InlineCategoryChecklist> = {
  title: '基礎/原子元件/InlineCategoryChecklist',
  component: InlineCategoryChecklist,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof InlineCategoryChecklist>;

const opt = (labels: string[], prefix: string) =>
  labels.map((label, i) => ({ value: `${prefix}_${i}`, label }));

/** The two groups from Bonny's mentee step-3 prototype. */
const prototypeCategories: Category[] = [
  {
    key: 'software',
    label: '軟體與資料',
    options: opt(
      [
        '前端工程師',
        '後端工程師',
        '全端工程師',
        '資料工程師',
        '資料分析師',
        'AI 工程師',
      ],
      'sw'
    ),
  },
  {
    key: 'product',
    label: '產品、設計與商業',
    options: opt(['UI/UX 設計師', '產品經理', '數位行銷', '專案經理'], 'pd'),
  },
];

function Controlled({
  categories,
  initial = [],
  maxSelected = 10,
  invalid,
}: {
  categories: Category[];
  initial?: string[];
  maxSelected?: number;
  invalid?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div className="max-w-[680px]">
      <p className="text-text-tertiary mb-3 text-xs">
        已選 {value.length} / {maxSelected}
      </p>
      <InlineCategoryChecklist
        categories={categories}
        value={value}
        onChange={setValue}
        maxSelected={maxSelected}
        invalid={invalid}
      />
    </div>
  );
}

export const Prototype: Story = {
  name: '原型資料（2 組 10 個）',
  render: () => (
    <Controlled categories={prototypeCategories} initial={['sw_0']} />
  ),
};

export const FullCatalog: Story = {
  name: '正式資料量（6 組 40 個，清單內捲動）',
  render: () => <Controlled categories={fullCatalog} />,
};

export const LimitReached: Story = {
  name: '已選滿 10 個：未勾的鎖住，已勾的可取消',
  render: () => (
    <Controlled
      categories={fullCatalog}
      initial={[
        'sw_0',
        'sw_1',
        'sw_2',
        'sw_3',
        'sw_4',
        'pd_0',
        'pd_1',
        'pd_2',
        'mkt_0',
        'mkt_1',
      ]}
    />
  ),
};

export const Invalid: Story = {
  name: '必填錯誤（aria-invalid）',
  render: () => <Controlled categories={prototypeCategories} invalid />,
};

export const Mobile: Story = {
  name: '手機 390px（單欄）',
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => <Controlled categories={fullCatalog} />,
};

export const Empty: Story = {
  name: '沒有可選項目',
  render: () => <Controlled categories={[]} />,
};
