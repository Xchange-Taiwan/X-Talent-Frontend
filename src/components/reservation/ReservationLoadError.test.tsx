import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';

import { ReservationLoadError } from './ReservationLoadError';

describe('ReservationLoadError', () => {
  it('calls onRetry and labels the retry click (X-Tracker #1031; a click, never an error count, #950)', () => {
    const onRetry = vi.fn();
    render(<ReservationLoadError onRetry={onRetry} />);

    const retry = screen.getByRole('button', { name: '重試' });
    expect(getAnalyticsClickPayloadFromElement(retry)).toEqual({
      buttonId: 'reservation_load_retry',
      location: 'reservation_list',
      feature: 'reservation',
    });

    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
