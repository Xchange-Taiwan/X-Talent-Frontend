import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { countTagsThatFit } from './tagFit';
import { WelcomeCardTagRow } from './WelcomeCardTagRow';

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

describe('WelcomeCardTagRow sizes (Bonny v76 / v8 tag line-height 18px)', () => {
  it('uses an 18px line height for tags and the 「+N」 chip (28px tall)', () => {
    render(
      <WelcomeCardTagRow
        variant="mentee"
        data-testid="row"
        items={[{ key: 'a', label: 'React' }]}
        hiddenCount={1}
      />
    );
    const row = screen.getByTestId('row');
    const tag = row.firstElementChild as HTMLElement;
    expect(tag.className).toContain('leading-[18px]');
    expect(tag.className).toContain('py-[5px]');
    expect(tag.className).not.toContain('leading-4');
    const chip = screen.getByTestId('welcome-card-more');
    expect(chip.className).toContain('leading-[18px]');
    expect(chip.className).toContain('py-1');
  });
});

describe('WelcomeCardTagRow measurement (layout mocked)', () => {
  const ROW_WIDTH = 288;
  let restore: (() => void)[] = [];

  beforeEach(() => {
    const clientWidth = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth'
    );
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.testid === 'row' ? ROW_WIDTH : 0;
      },
    });
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      font: '',
      // 12px per character, like a 12px CJK font.
      measureText: (text: string) => ({ width: Array.from(text).length * 12 }),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    const realGetComputedStyle = window.getComputedStyle;
    const spy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((el: Element) => {
        const base = realGetComputedStyle(el);
        return {
          ...base,
          fontWeight: '400',
          fontSize: '12px',
          fontFamily: 'sans-serif',
          letterSpacing: '0.6px',
          paddingLeft: '9px',
          paddingRight: '9px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          columnGap: '6px',
        } as CSSStyleDeclaration;
      });
    restore = [
      () => {
        if (clientWidth) {
          Object.defineProperty(
            HTMLElement.prototype,
            'clientWidth',
            clientWidth
          );
        }
      },
      () => {
        HTMLCanvasElement.prototype.getContext = getContext;
      },
      () => spy.mockRestore(),
    ];
  });

  afterEach(() => {
    restore.forEach((fn) => fn());
  });

  it('folds overflowing tags into 「+N」, counting the tags already left out', () => {
    // Each tag: 8 chars x 12 + 8 x .6 tracking + 18 padding = 119px.
    // 3 tags (369) and 2 tags + 「+3」 (296) overflow 288; 1 tag + 「+4」 fits.
    render(
      <WelcomeCardTagRow
        variant="mentee"
        data-testid="row"
        items={[
          { key: 'a', label: '前端工程師前端工' },
          { key: 'b', label: '後端工程師後端工' },
          { key: 'c', label: '全端工程師全端工' },
        ]}
        hiddenCount={2}
      />
    );
    const row = screen.getByTestId('row');
    expect(row.querySelectorAll('[data-welcome-tag]')).toHaveLength(1);
    expect(row.lastElementChild).toHaveTextContent('+4');
    expect(row.lastElementChild).toHaveTextContent('還有 4 項');
    expect(screen.queryByText('後端工程師後端工')).not.toBeInTheDocument();
  });

  it('keeps short tags that fit without a 「+N」 chip', () => {
    render(
      <WelcomeCardTagRow
        variant="mentor"
        data-testid="row"
        items={[
          { key: 'a', label: 'React' },
          { key: 'b', label: 'TS' },
          { key: 'c', label: 'Go' },
        ]}
        hiddenCount={0}
      />
    );
    const row = screen.getByTestId('row');
    expect(row.querySelectorAll('[data-welcome-tag]')).toHaveLength(3);
    expect(screen.queryByTestId('welcome-card-more')).not.toBeInTheDocument();
  });
});
