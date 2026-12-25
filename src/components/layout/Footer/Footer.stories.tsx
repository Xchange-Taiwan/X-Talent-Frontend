import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { Footer } from './Footer';

const meta: Meta<typeof Footer> = {
  title: '佈局元件/Footer',
  component: Footer,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Footer>;

/**
 * GA（X-Tracker #1040）：「關於」「相關連結」「XChange 社群連結」三欄各送
 * `footer_legal_link`／`footer_about_link`／`footer_social_link`（`footer`），
 * 用連結的 `link_url` 區分，不送連結文字。
 */
export const Default: Story = {
  render: () => <Footer />,
};
