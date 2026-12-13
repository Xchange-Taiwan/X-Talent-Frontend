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

  it('folds 5 skills to 2 tags + 「+3」 on the 274px mentee row (12/06 prototype: React, TypeScript, +3)', () => {
    // 65 + 99 + 74 + 2 gaps of 10 = 258 fits, but 3 tags still leave 2 hidden:
    // 258 + 10 + 32 = 300 > 274, so the third folds in: 65 + 10 + 99 + 10 + 32.
    expect(
      countTagsThatFit({
        tagWidths: [65, 99, 74, 62, 90],
        rowWidth: 274,
        gap: 10,
        baseHiddenCount: 0,
        chipWidth: () => 32,
      })
    ).toBe(2);
  });

  it('keeps every tag, and adds no 「+N」 width, when they exactly fit', () => {
    expect(
      countTagsThatFit({
        tagWidths: [65, 99, 74],
        rowWidth: 258,
        gap: 10,
        baseHiddenCount: 0,
        chipWidth: () => 32,
      })
    ).toBe(3);
  });

  it('counts a single tag wider than the row as one shown tag (it truncates)', () => {
    expect(
      countTagsThatFit({
        tagWidths: [900],
        rowWidth: 274,
        gap: 10,
        baseHiddenCount: 0,
        chipWidth: () => 32,
      })
    ).toBe(1);
  });

  it('shows nothing for no tags', () => {
    expect(
      countTagsThatFit({
        tagWidths: [],
        rowWidth: 274,
        gap: 10,
        baseHiddenCount: 0,
        chipWidth: () => 32,
      })
    ).toBe(0);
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

describe('WelcomeCardTagRow comfortable size (mentee skills, #998)', () => {
  it('uses 13px / 22px tags with 14px side padding and a 10px gap; 「+N」 stays 12px / 18px', () => {
    render(
      <WelcomeCardTagRow
        variant="mentee"
        size="comfortable"
        data-testid="row"
        items={[{ key: 'a', label: 'React' }]}
        hiddenCount={1}
      />
    );
    const row = screen.getByTestId('row');
    expect(row.className).toContain('gap-2.5');
    expect(row.className).toContain('overflow-hidden');
    const tag = row.firstElementChild as HTMLElement;
    expect(tag.className).toContain('text-[13px]');
    expect(tag.className).toContain('leading-[22px]');
    expect(tag.className).toContain('px-3.5');
    expect(tag.className).toContain('py-[7px]');
    const chip = screen.getByTestId('welcome-card-more');
    expect(chip.className).toContain('text-xs');
    expect(chip.className).toContain('leading-[18px]');
    expect(chip.className).toContain('shrink-0');
    // Centred ~28px pill, not stretched to the 36px tag height.
    expect(chip.className).toContain('self-center');
  });
});

describe('WelcomeCardTagRow measurement (layout mocked)', () => {
  const ROW_WIDTH = 288;
  let tagPadX = 9;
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
          paddingLeft: `${tagPadX}px`,
          paddingRight: `${tagPadX}px`,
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
    tagPadX = 9;
  });

  it('keeps 「+N」 beside a single over-long skill, which truncates instead of pushing it out', () => {
    tagPadX = 14;
    render(
      <WelcomeCardTagRow
        variant="mentee"
        size="comfortable"
        data-testid="row"
        items={[
          { key: 'a', label: 'React Server Components 與 Next.js App Router' },
          { key: 'b', label: 'TypeScript' },
          { key: 'c', label: 'Figma' },
        ]}
        hiddenCount={0}
      />
    );
    const row = screen.getByTestId('row');
    const tags = row.querySelectorAll<HTMLElement>('[data-welcome-tag]');
    expect(tags).toHaveLength(1);
    expect(tags[0].className).toContain('truncate');
    expect(tags[0].className).toContain('min-w-0');
    expect(row.lastElementChild).toBe(screen.getByTestId('welcome-card-more'));
    expect(row.lastElementChild).toHaveTextContent('+2');
    expect(row.lastElementChild?.className).toContain('shrink-0');
  });

  it('counts only the skills that were folded away', () => {
    tagPadX = 14;
    // Tags: 5 chars x 12 + 5 x .6 tracking + 28 padding = 91; the 3 folded
    // skills need 「+3」 (24 + 20 = 44): 91 + 91 + 6 + 6 + 44 = 238 fits 288,
    // while 3 tags + 「+2」 (91 x 3 + 12 + 6 + 44 = 335) do not.
    render(
      <WelcomeCardTagRow
        variant="mentee"
        size="comfortable"
        data-testid="row"
        items={['React', 'Redux', 'Figma', 'Sketch', 'Vue.js'].map((label) => ({
          key: label,
          label,
        }))}
        hiddenCount={0}
      />
    );
    const row = screen.getByTestId('row');
    expect(row.querySelectorAll('[data-welcome-tag]')).toHaveLength(2);
    expect(row.lastElementChild).toHaveTextContent('+3');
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
