import { describe, expect, it } from 'vitest';

import { cn, CUSTOM_FONT_SIZE_KEYS, enumToOptionsArray } from './utils';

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
  it('treats text-13 as a font size, not a colour', () => {
    expect(cn('text-text-primary', 'text-13')).toBe(
      'text-text-primary text-13'
    );
    expect(cn('text-sm', 'text-13')).toBe('text-13');
    expect(cn('text-13', 'lg:text-sm', 'text-brand-700')).toBe(
      'text-13 lg:text-sm text-brand-700'
    );
  });

  it('registers exactly the font sizes defined in tailwind.config.js', async () => {
    const config = (await import('../../tailwind.config.js')).default as {
      theme: { extend: { fontSize: Record<string, unknown> } };
    };
    expect([...CUSTOM_FONT_SIZE_KEYS].sort()).toEqual(
      Object.keys(config.theme.extend.fontSize).sort()
    );
  });
});
