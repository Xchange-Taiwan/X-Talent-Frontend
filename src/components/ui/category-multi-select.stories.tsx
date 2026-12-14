import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';

import { CategoryMultiSelect } from './category-multi-select';

const meta: Meta<typeof CategoryMultiSelect> = {
  title: '基礎/原子元件/CategoryMultiSelect',
  component: CategoryMultiSelect,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof CategoryMultiSelect>;

const CATEGORIES = [
  {
    key: 'position',
    label: '專業角色 (Positions)',
    options: [
      { value: 'frontend', label: '前端工程師 (Frontend)' },
      { value: 'backend', label: '後端工程師 (Backend)' },
      { value: 'pm', label: '產品經理 (Product Manager)' },
    ],
  },
  {
    key: 'skill',
    label: '專業技能 (Skills)',
    options: [
      { value: 'react', label: 'React' },
      { value: 'typescript', label: 'TypeScript' },
      { value: 'node', label: 'Node.js' },
    ],
  },
  {
    key: 'topic',
    label: '諮詢主題 (Topics)',
    options: [
      { value: 'career', label: '職涯規劃 (Career Planning)' },
      { value: 'resume', label: '履歷健檢 (Resume Review)' },
      { value: 'mock-interview', label: '模擬面試 (Mock Interview)' },
    ],
  },
];

const CategoryMultiSelectDemo = (
  args: React.ComponentProps<typeof CategoryMultiSelect>
) => {
  const [selected, setSelected] = useState<string[]>(['frontend']);
  return (
    <div className="max-w-md">
      <CategoryMultiSelect
        {...args}
        categories={CATEGORIES}
        value={selected}
        onChange={setSelected}
      />
      <div className="text-text-tertiary mt-4 text-sm">
        已選取: {selected.join(', ') || '無'}
      </div>
    </div>
  );
};

const CategoryMultiSelectFlatDemo = (
  args: React.ComponentProps<typeof CategoryMultiSelect>
) => {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="max-w-md">
      <CategoryMultiSelect
        {...args}
        flat
        categories={CATEGORIES}
        value={selected}
        onChange={setSelected}
      />
    </div>
  );
};

// 1. Basic Interactive Demo
export const Default: Story = {
  render: (args) => <CategoryMultiSelectDemo {...args} />,
};

// 2. Flat List Demo
/** 分組預設展開、不顯示底部計數行（onboarding 選擇器的用法，#1021）。 */
export const DefaultExpandedNoFooter: Story = {
  name: '分組預設展開、無底部計數（defaultExpanded，#1021）',
  render: (args) => (
    <CategoryMultiSelectDemo
      {...args}
      defaultExpanded
      limitHelperText={() => ''}
    />
  ),
};

/** `density="compact"`：搜尋框 40px（桌機與手機都是）。 */
export const CompactDensity: Story = {
  name: '密度 compact：搜尋框 40px（#1021）',
  render: (args) => (
    <CategoryMultiSelectDemo
      {...args}
      defaultExpanded
      density="compact"
      limitHelperText={() => ''}
    />
  ),
};

/** `density="touch"`：搜尋框與每一列都是 44px（手機底部面板）。 */
export const TouchDensity: Story = {
  name: '密度 touch：搜尋框與列高 44px（#1021）',
  render: (args) => (
    <CategoryMultiSelectDemo
      {...args}
      defaultExpanded
      density="touch"
      limitHelperText={() => ''}
    />
  ),
};

export const FlatList: Story = {
  render: (args) => <CategoryMultiSelectFlatDemo {...args} />,
};
