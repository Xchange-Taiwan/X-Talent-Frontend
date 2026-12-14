import type { Meta, StoryObj } from '@storybook/nextjs';
import { fn } from 'storybook/test';

import { ReservationLoadError } from './ReservationLoadError';

const meta: Meta<typeof ReservationLoadError> = {
  title: '業務模組元件/預約管理(Reservation)/ReservationLoadError',
  component: ReservationLoadError,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          '預約分頁第一頁讀取失敗時取代清單顯示的「載入失敗 + 重試」卡片，避免把請求失敗誤顯示成「目前尚無資料」（#1018）。',
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="bg-background-white mx-auto max-w-[800px] p-4">
        <Story />
      </div>
    ),
  ],
  args: {
    onRetry: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof ReservationLoadError>;

export const Default: Story = {};
