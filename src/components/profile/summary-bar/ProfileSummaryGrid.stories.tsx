import type { Meta, StoryObj } from '@storybook/nextjs';
import { Briefcase, Compass, MapPin, Star, Users } from 'lucide-react';

import { ProfileSummaryGrid } from './ProfileSummaryGrid';
import {
  SUMMARY_ICON_CLASS_NAME,
  SUMMARY_UNIT_CLASS_NAME,
  SUMMARY_VALUE_CLASS_NAME,
  SUMMARY_VALUE_ROW_CLASS_NAME,
} from './profileSummaryLayout';

const meta: Meta<typeof ProfileSummaryGrid> = {
  title: '業務模組元件/個人檔案(Profile)/ProfileSummaryGrid',
  component: ProfileSummaryGrid,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof ProfileSummaryGrid>;

const value = (text: string, unit?: string) => (
  <div className={SUMMARY_VALUE_ROW_CLASS_NAME}>
    <span className={SUMMARY_VALUE_CLASS_NAME}>{text}</span>
    {unit && <span className={SUMMARY_UNIT_CLASS_NAME}>{unit}</span>}
  </div>
);

const icon = (Icon: typeof Star) => (
  <Icon
    className={`text-text-tertiary ${SUMMARY_ICON_CLASS_NAME}`}
    aria-hidden="true"
  />
);

/** Four cells: one row from md, a 2 × 2 grid below md. */
export const FourCells: Story = {
  args: {
    ariaLabel: '導師摘要資訊',
    testId: 'summary-grid-story',
    cells: [
      {
        key: 'rating',
        label: '評分',
        icon: icon(Star),
        content: value('8.5', '/ 10'),
      },
      {
        key: 'meetings',
        label: '已完成 1-on-1',
        icon: icon(Users),
        content: value('128', '場'),
      },
      {
        key: 'experience',
        label: '經驗',
        icon: icon(Briefcase),
        content: value('5–10 年'),
      },
      {
        key: 'location',
        label: '地點',
        icon: icon(MapPin),
        content: value('臺灣'),
      },
    ],
  },
};

/** Three cells: below md the third cell sits alone on a second row under a divider. */
export const ThreeCells: Story = {
  args: {
    ariaLabel: '學員摘要資訊',
    testId: 'summary-grid-story',
    cells: [
      {
        key: 'experience',
        label: '經驗',
        icon: icon(Briefcase),
        content: value('1–3 年'),
      },
      {
        key: 'location',
        label: '地點',
        icon: icon(MapPin),
        content: value('臺灣'),
      },
      {
        key: 'directions',
        label: '探索方向',
        icon: icon(Compass),
        content: value('2', '個職位方向'),
      },
    ],
  },
};

/** 390px viewport (below md): the units (/ 10, 場) are 14px with a 28px line-height, same as the big number (#1011). */
export const Mobile390FourCells: Story = {
  name: '手機 390px：單位行高 28px（四格）',
  args: FourCells.args,
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  parameters: {
    layout: 'padded',
    viewport: {
      options: {
        mobile390: {
          name: 'Mobile 390',
          styles: { width: '390px', height: '844px' },
        },
      },
    },
  },
};

/** 390px viewport (below md): 個職位方向 unit, mentee summary bar (#1011). */
export const Mobile390ThreeCells: Story = {
  name: '手機 390px：單位行高 28px（學員三格）',
  args: ThreeCells.args,
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  parameters: {
    layout: 'padded',
    viewport: {
      options: {
        mobile390: {
          name: 'Mobile 390',
          styles: { width: '390px', height: '844px' },
        },
      },
    },
  },
};
