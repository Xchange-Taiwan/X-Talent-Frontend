import { describe, expect, it } from 'vitest';

import { fontSizes } from '@/design/tokens/font-size';

import { cn, enumToOptionsArray } from './utils';

describe('enumToOptionsArray', () => {
  it('converts a string enum to { value, label } array', () => {
    enum Color {
      RED = '紅色',
      GREEN = '綠色',
      BLUE = '藍色',
    }

    const result = enumToOptionsArray(Color);

    expect(result).toEqual([
      { value: 'RED', label: '紅色' },
      { value: 'GREEN', label: '綠色' },
      { value: 'BLUE', label: '藍色' },
    ]);
  });

  it('handles empty enum/object', () => {
    const result = enumToOptionsArray({});
    expect(result).toEqual([]);
  });
});

describe('cn with the custom font sizes (#1007)', () => {
  it.each(Object.keys(fontSizes))(
    'keeps the colour class next to text-%s and drops a competing size',
    (key) => {
      // Built at runtime: every key of font-size.ts, including ones added later.
      const size = ['text', key].join('-');
      expect(cn('text-text-primary', size)).toBe(`text-text-primary ${size}`);
      expect(cn(size, 'text-text-primary')).toBe(`${size} text-text-primary`);
      expect(cn('text-sm', size)).toBe(size);
    }
  );

  it('registers the large-button text-15 (15px / 22px, #1010) in the shared scale', () => {
    expect(fontSizes['15']).toEqual(['15px', { lineHeight: '22px' }]);
    expect(cn('text-sm text-text-white', 'text-15')).toBe(
      'text-text-white text-15'
    );
  });

  it('registers the profile summary value size text-22 (#1006)', () => {
    expect(fontSizes).toHaveProperty('22');
    expect(cn('text-22', 'text-text-white')).toBe('text-22 text-text-white');
    expect(cn('text-text-primary text-22', 'md:text-2xl')).toBe(
      'text-text-primary text-22 md:text-2xl'
    );
  });

  it('registers the welcome card badge size text-10 (#1004) so cn() keeps the badge colour', () => {
    expect(fontSizes['10']).toEqual(['10px', { lineHeight: '1' }]);
    expect(cn('text-welcome-card-ink text-10', 'text-brand-700')).toBe(
      'text-10 text-brand-700'
    );
    expect(cn('text-text-primary text-22 leading-[30px]')).toBe(
      'text-text-primary text-22 leading-[30px]'
    );
  });

  it('keeps responsive overrides and colours apart', () => {
    expect(cn('text-13', 'lg:text-sm', 'text-brand-700')).toBe(
      'text-13 lg:text-sm text-brand-700'
    );
  });
});
