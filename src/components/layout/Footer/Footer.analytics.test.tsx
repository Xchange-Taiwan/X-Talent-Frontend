import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackEvent: vi.fn(),
}));

import {
  getAnalyticsClickPayloadFromElement,
  trackButtonClick,
  trackEvent,
} from '@/lib/analytics';

import { Footer } from './Footer';

/**
 * X-Tracker #1040: every Footer link carries one declarative click id per
 * group; the link's own href becomes link_url, so the label text never goes
 * to GA.
 */
describe('Footer GA link clicks (X-Tracker #1040)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const payloadOf = (name: string) =>
    getAnalyticsClickPayloadFromElement(screen.getByRole('link', { name }));

  it.each([
    ['隱私權政策', 'footer_legal_link', '/privacy'],
    ['服務條款', 'footer_legal_link', '/terms'],
    ['XChange Website', 'footer_about_link', 'https://xchange.com.tw/'],
    [
      'X-IMPACT Podcast',
      'footer_about_link',
      'https://podcasts.apple.com/us/podcast/x-impact/id1514930493?l=zh-Hant-TW',
    ],
    [
      'XChange Medium',
      'footer_about_link',
      'https://xchange-taiwan.medium.com/',
    ],
    [
      'Facebook 粉絲專頁',
      'footer_social_link',
      'https://www.facebook.com/XChange.tw/?locale=zh_TW',
    ],
    [
      'Instagram 商業檔案',
      'footer_social_link',
      'https://www.instagram.com/xchange.tw/',
    ],
  ])('%s → %s with link_url %s', (name, buttonId, destination) => {
    render(<Footer />);
    expect(payloadOf(name)).toEqual({
      buttonId,
      location: 'footer',
      feature: 'navigation',
      destination,
    });
  });

  it('tracks all seven links and nothing else in the footer', () => {
    const { container } = render(<Footer />);
    const annotated = container.querySelectorAll('[data-analytics-click]');
    expect(annotated).toHaveLength(7);
    for (const el of Array.from(annotated)) {
      expect(el.tagName).toBe('A');
    }
  });

  it('the sent event has button_id, footer location and link_url but no label text', () => {
    render(<Footer />);
    const payload = payloadOf('Facebook 粉絲專頁');
    expect(payload).not.toBeNull();
    trackButtonClick(payload!);

    expect(trackEvent).toHaveBeenCalledTimes(1);
    const event = vi.mocked(trackEvent).mock.calls[0][0];
    expect(event.name).toBe('button_click');
    expect(event.feature).toBe('navigation');
    expect(event.metadata).toMatchObject({
      button_id: 'footer_social_link',
      button_location: 'footer',
      link_url: 'https://www.facebook.com/XChange.tw/?locale=zh_TW',
    });
    expect(JSON.stringify(event)).not.toContain('粉絲專頁');
  });
});
