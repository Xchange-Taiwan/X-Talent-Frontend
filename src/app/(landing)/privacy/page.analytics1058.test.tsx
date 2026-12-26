import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import PrivacyPolicyPage from './page';

// X-Tracker #1058: outbound links on the privacy page (M1-6).

describe('privacy page analytics (#1058)', () => {
  it('tags both contact mailto links without sending the address', () => {
    render(<PrivacyPolicyPage />);
    const mailLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('mailto:'));
    expect(mailLinks).toHaveLength(2);
    for (const link of mailLinks) {
      const payload = getAnalyticsClickPayloadFromElement(link);
      expect(payload).toMatchObject({
        buttonId: 'legal_contact_email_link',
        location: 'privacy_page',
        feature: 'navigation',
      });
      expect(payload?.destination).toBeUndefined();
    }
  });

  it('tags the feedback form link and carries its URL', () => {
    render(<PrivacyPolicyPage />);
    const formLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.includes('forms.gle'));
    expect(formLinks).toHaveLength(1);
    expect(getAnalyticsClickPayloadFromElement(formLinks[0]!)).toMatchObject({
      buttonId: 'legal_feedback_form_link',
      location: 'privacy_page',
      feature: 'navigation',
      destination: formLinks[0]!.getAttribute('href'),
    });
  });
});
