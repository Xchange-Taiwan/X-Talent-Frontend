import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useState } from 'react';

import { ExperienceReorderHeader } from './ExperienceReorderHeader';

const meta: Meta<typeof ExperienceReorderHeader> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/ExperienceReorderHeader',
  component: ExperienceReorderHeader,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ExperienceReorderHeader>;

export const MultipleItems: Story = {
  args: {
    index: 0,
    total: 2,
    itemLabel: '工作經驗',
    onMove: () => {},
  },
};

export const SingleItem: Story = {
  args: {
    index: 0,
    total: 1,
    itemLabel: '工作經驗',
    onMove: () => {},
  },
};

function ReorderableCards() {
  const [items, setItems] = useState([
    '工作經驗 A',
    '工作經驗 B',
    '工作經驗 C',
  ]);
  const move = (from: number, to: number) =>
    setItems((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  return (
    <div className="flex max-w-md flex-col gap-4">
      {items.map((item, index) => (
        <section
          key={item}
          aria-label={item}
          className="border-background-border rounded-xl border p-4"
        >
          <ExperienceReorderHeader
            index={index}
            total={items.length}
            itemLabel="工作經驗"
            onMove={move}
          />
          <p className="text-sm">{item}</p>
        </section>
      ))}
    </div>
  );
}

/**
 * Three keyed cards: after 移到最前 / 上一筆 / 下一筆 / 最後, keyboard focus
 * follows the moved card's 調整順序 button to its new position.
 */
export const ReorderKeepsFocus: Story = {
  name: '調整順序後焦點跟著移動的卡片',
  render: () => <ReorderableCards />,
};
