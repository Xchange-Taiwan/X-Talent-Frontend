import type { Meta, StoryObj } from '@storybook/nextjs';

import { PersonalLinksGrid } from './PersonalLinksGrid';
import { resolveDisplaySocialLinks } from './platformLabelMap';

const meta: Meta<typeof PersonalLinksGrid> = {
  title: '業務模組元件/個人檔案(Profile)/View/PersonalLinksGrid',
  component: PersonalLinksGrid,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof PersonalLinksGrid>;

export const MixedAvailableAndUnavailable: Story = {
  args: {
    links: resolveDisplaySocialLinks([
      { platform: 'linkedin', url: 'https://www.linkedin.com/in/zahra' },
      { platform: 'github', url: 'https://github.com/zahra' },
      { platform: 'website', url: 'https://zahra.design' },
    ]),
  },
};

export const AllAvailable: Story = {
  args: {
    links: resolveDisplaySocialLinks([
      { platform: 'linkedin', url: 'https://www.linkedin.com/in/zahra' },
      { platform: 'facebook', url: 'https://www.facebook.com/zahra' },
      { platform: 'instagram', url: 'https://www.instagram.com/zahra' },
      { platform: 'twitter', url: 'https://x.com/zahra' },
      { platform: 'youtube', url: 'https://www.youtube.com/@zahra' },
      { platform: 'github', url: 'https://github.com/zahra' },
      { platform: 'website', url: 'https://zahra.design' },
    ]),
  },
};

export const AllEmpty: Story = {
  args: {
    links: [],
  },
};

/**
 * Unset platforms keep their brand-colour icon with muted text; the grid is
 * pulled 12px left so icons line up with the section heading (#1006).
 */
export const AlignedUnderSectionHeading: Story = {
  args: MixedAvailableAndUnavailable.args,
  render: (args) => (
    <section>
      <h2 className="text-text-primary mb-5 text-xl leading-7 font-bold">
        個人連結
      </h2>
      <PersonalLinksGrid {...args} />
    </section>
  ),
};

/**
 * 390px viewport (below md): 13px / 19.5px text, 8px icon gap, 12px row gap,
 * links still at least 44px tall (Design Hub mobile, #1011). Desktop stays
 * 14px / 20px with a 10px icon gap and 16px row gap.
 */
export const Mobile390: Story = {
  name: '手機 390px（13px / 19.5px、列距 12、圖示間距 8）',
  args: AllAvailable.args,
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
  render: (args) => (
    <section className="px-5">
      <h2 className="text-text-primary mb-5 text-lg leading-[26px] font-bold">
        個人連結
      </h2>
      <PersonalLinksGrid {...args} />
    </section>
  ),
};
