import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { OnboardingResumeDraftLink } from './OnboardingResumeDraftLink';

describe('OnboardingResumeDraftLink (#1022)', () => {
  it('calls onClick', () => {
    const onClick = vi.fn();
    render(<OnboardingResumeDraftLink onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: '繼續上次填寫' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is tucked up under the input (cancels the 24px step gap) when no message is shown', () => {
    render(<OnboardingResumeDraftLink onClick={vi.fn()} />);
    expect(screen.getByTestId('onboarding-resume-draft')).toHaveClass('-mt-6');
  });

  it('keeps the step gap, so it sits below the message, while the field above shows an error', () => {
    render(<OnboardingResumeDraftLink onClick={vi.fn()} followsFieldError />);
    expect(screen.getByTestId('onboarding-resume-draft')).not.toHaveClass(
      '-mt-6'
    );
  });
});

describe('OnboardingResumeDraftLink analytics (#1057)', () => {
  it('tags 繼續上次填寫 for the click delegation', () => {
    render(<OnboardingResumeDraftLink onClick={vi.fn()} />);
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '繼續上次填寫' })
      )
    ).toMatchObject({
      buttonId: 'onboarding_resume_draft',
      location: 'onboarding',
      feature: 'onboarding',
    });
  });
});
