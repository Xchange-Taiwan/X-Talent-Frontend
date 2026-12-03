import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { ReservationStatusBadge } from './ReservationStatusBadge';

const nowSec = () => Math.floor(Date.now() / 1000);

/**
 * #1007: `cn()` now knows `text-11` is a font size. Before, tailwind-merge
 * treated it as a text colour, so the badge lost either its 11px size (the
 * status colour came later) or its status colour (a `text-11` className from
 * ReservationIdentity came later).
 */
describe('ReservationStatusBadge classes', () => {
  it('keeps both the 11px size and the status colour', () => {
    render(
      <ReservationStatusBadge
        dtstart={nowSec() + 3 * 24 * 3600}
        dtend={nowSec() + 3 * 24 * 3600 + 3600}
      />
    );
    expect(screen.getByRole('status')).toHaveClass(
      'text-11',
      'text-text-tertiary'
    );
  });

  it('keeps the status colour when ReservationIdentity passes text-11 again', () => {
    render(
      <ReservationStatusBadge
        dtstart={nowSec() + 3 * 24 * 3600}
        dtend={nowSec() + 3 * 24 * 3600 + 3600}
        className="text-11 shrink-0 px-1.5 font-normal"
      />
    );
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass('text-11', 'text-text-tertiary', 'font-normal');
    expect(badge).not.toHaveClass('font-medium');
  });

  it('keeps the size for an imminent (error colour) badge', () => {
    render(
      <ReservationStatusBadge
        dtstart={nowSec() + 4 * 60}
        dtend={nowSec() + 3600}
      />
    );
    expect(screen.getByRole('status')).toHaveClass(
      'text-11',
      'text-status-error-default'
    );
  });
});
