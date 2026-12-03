import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TimeSelectPair } from './SlotFormControls';

describe('TimeSelectPair triggers (#1010)', () => {
  it('stay 48px / 16px on every width: the shared md:h-11 / md:text-sm defaults are overridden', () => {
    render(
      <TimeSelectPair
        hourValue="09"
        minuteValue="30"
        onHourChange={vi.fn()}
        onMinuteChange={vi.fn()}
      />
    );

    const triggers = screen.getAllByRole('combobox');
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      expect(trigger).toHaveClass(
        'h-12',
        'md:h-12',
        'text-base',
        'md:text-base',
        'w-24',
        'lg:w-28'
      );
      expect(trigger).not.toHaveClass('md:h-11');
      expect(trigger).not.toHaveClass('md:text-sm');
    }
  });
});
