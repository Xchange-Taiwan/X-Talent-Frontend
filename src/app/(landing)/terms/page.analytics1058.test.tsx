import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import TermsOfServicePage from './page';

// X-Tracker #1058: in-body links on the terms page (M1-5 (a), M1-6).

function linksWhere(predicate: (href: string) => boolean): HTMLElement[] {
  return screen
    .getAllByRole('link')
    .filter((link) => predicate(link.getAttribute('href') ?? ''));
}

describe('terms page analytics (#1058)', () => {
  it('tags both in-body privacy policy links', () => {
    render(<TermsOfServicePage />);
    const privacyLinks = linksWhere((href) => href === '/privacy');
    expect(privacyLinks).toHaveLength(2);
    for (const link of privacyLinks) {
      expect(getAnalyticsClickPayloadFromElement(link)).toMatchObject({
        buttonId: 'legal_privacy_link',
        location: 'terms_page',
        feature: 'navigation',
        destination: '/privacy',
      });
    }
  });

  it('tags the contact mailto link without sending the address', () => {
    render(<TermsOfServicePage />);
    const mailLinks = linksWhere((href) => href.startsWith('mailto:'));
    expect(mailLinks).toHaveLength(1);
    const payload = getAnalyticsClickPayloadFromElement(mailLinks[0]!);
    expect(payload).toMatchObject({
      buttonId: 'legal_contact_email_link',
      location: 'terms_page',
      feature: 'navigation',
    });
    expect(payload?.destination).toBeUndefined();
  });

  it('tags the feedback form link', () => {
    render(<TermsOfServicePage />);
    const formLinks = linksWhere((href) => href.includes('forms.gle'));
    expect(formLinks).toHaveLength(1);
    expect(getAnalyticsClickPayloadFromElement(formLinks[0]!)).toMatchObject({
      buttonId: 'legal_feedback_form_link',
      location: 'terms_page',
      feature: 'navigation',
      destination: formLinks[0]!.getAttribute('href'),
    });
  });
});
