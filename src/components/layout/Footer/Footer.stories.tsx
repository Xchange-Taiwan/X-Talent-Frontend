import type { Meta, StoryObj } from '@storybook/nextjs';
import React from 'react';

import { Footer } from './Footer';
import { OnboardingFooter } from './OnboardingFooter';

const meta: Meta<typeof Footer> = {
  title: '佈局元件/Footer',
  component: Footer,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Footer>;

export const Default: Story = {
  render: () => <Footer />,
};

/** 新手引導頁（學員 4 步、導師 6 步）只顯示這一行，高度同導覽列（#1020）。 */
export const Onboarding: Story = {
  name: '新手引導精簡頁尾（© X-Talent）',
  render: () => <OnboardingFooter />,
};
