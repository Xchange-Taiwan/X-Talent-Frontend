/**
 * Custom font-size scale (`text-11`, `text-13`, ...). Single source of truth
 * for both `tailwind.config.js` (`theme.extend.fontSize`) and `cn()` in
 * `src/lib/utils.ts`, which registers these keys with tailwind-merge so a
 * `text-<key>` class is merged as a font size, not a text colour.
 */
export type FontSizeToken = [string, { lineHeight: string }];

export const fontSizes: Readonly<Record<string, FontSizeToken>> = {
  // Welcome flip card MENTOR badge (#1004).
  10: ['10px', { lineHeight: '1' }],
  11: ['11px', { lineHeight: '1' }],
  13: ['13px', { lineHeight: '1' }],
  14: ['14px', { lineHeight: '1.4' }],
  // Large primary button label (Design Hub --ds-action-font-size-lg, #1010)
  15: ['15px', { lineHeight: '22px' }],
  18: ['18px', { lineHeight: '1.4' }],
  // Profile summary values below md (Design Hub .mp-summary, #1006).
  22: ['22px', { lineHeight: '28px' }],
  28: ['28px', { lineHeight: '1' }],
  32: ['32px', { lineHeight: '1.25' }],
  36: ['36px', { lineHeight: '1.25' }],
};
