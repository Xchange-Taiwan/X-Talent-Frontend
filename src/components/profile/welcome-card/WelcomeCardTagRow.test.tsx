import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { countTagsThatFit, WelcomeCardTagRow } from './WelcomeCardTagRow';

const chipWidth = (hidden: number) => 20 + String(hidden).length * 7;

describe('countTagsThatFit (Bonny Q5: 「+N」 stays next to the last tag)', () => {
  it('keeps every tag when the row fits', () => {
    expect(
      countTagsThatFit({
        tagWidths: [60, 60, 60],
        rowWidth: 288,
        gap: 6,
        baseHiddenCount: 0,
        chipWidth,
      })
    ).toBe(3);
  });

  it('counts the 「+N」 chip and its gap when tags were already left out', () => {
    // 3 x 83 + 2 gaps = 261; + gap 6 + chip 27 = 294 > 288 -> fold one tag.
    expect(
      countTagsThatFit({
        tagWidths: [83, 83, 83],
        rowWidth: 288,
        gap: 6,
        baseHiddenCount: 1,
        chipWidth,
      })
    ).toBe(2);
  });

  it('folds trailing tags into 「+N」 when they are too wide (390px card)', () => {
    expect(
      countTagsThatFit({
        tagWidths: [150, 120, 90],
        rowWidth: 288,
        gap: 6,
        baseHiddenCount: 0,
        chipWidth,
      })
    ).toBe(1);
  });

  it('always keeps at least one tag, which then truncates', () => {
    expect(
      countTagsThatFit({
        tagWidths: [400, 50],
        rowWidth: 288,
        gap: 6,
        baseHiddenCount: 3,
        chipWidth,
      })
    ).toBe(1);
  });
});

describe('WelcomeCardTagRow', () => {
  it('renders the tags and a trailing 「+N」 chip on one non-wrapping row', () => {
    render(
      <WelcomeCardTagRow
        variant="mentee"
        data-testid="row"
        items={[
          { key: 'a', label: 'React' },
          { key: 'b', label: 'TypeScript' },
        ]}
        hiddenCount={2}
      />
    );
    const row = screen.getByTestId('row');
    expect(row.className).toContain('flex-nowrap');
    expect(row.lastElementChild).toHaveTextContent('+2');
    expect(row.lastElementChild).toHaveTextContent('還有 2 項');
  });

  it('renders nothing without tags', () => {
    const { container } = render(
      <WelcomeCardTagRow variant="mentor" items={[]} hiddenCount={0} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
