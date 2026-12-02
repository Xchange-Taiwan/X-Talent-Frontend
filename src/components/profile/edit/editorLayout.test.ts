import { describe, expect, it } from 'vitest';

import { CHAPTER_NAV_STICKY_CLASSES, EDITOR_ROW_CLASSES } from './editorLayout';

// The site header height lives in one place: `--header-height` on :root
// (src/styles/global.css), shared with Header.tsx, layout.tsx, toast.tsx and
// the onboarding stepper (#1003). The editor's sticky chapter nav and the
// chapter scroll targets must read it instead of repeating 70px (#1007).
describe('editor header offsets', () => {
  it('sticks the chapter nav under the shared --header-height', () => {
    const classes = CHAPTER_NAV_STICKY_CLASSES.split(' ');
    expect(classes).toEqual(
      expect.arrayContaining([
        'sticky',
        'top-[calc(var(--header-height)_+_var(--banner-height,0px))]',
        'lg:top-[calc(var(--header-height)_+_30px_+_var(--banner-height,0px))]',
      ])
    );
    expect(CHAPTER_NAV_STICKY_CLASSES).not.toContain('70px');
  });
});

describe('EDITOR_ROW_CLASSES (#1007)', () => {
  // Design Hub mentee-edit, measured title bottom -> first control top:
  // 36px at 390, 40px at 768; side by side (28px gap) from lg / 1024.
  it('stacks the section title 36px above its first control, 40px from sm', () => {
    expect(EDITOR_ROW_CLASSES.split(' ')).toEqual([
      'flex',
      'flex-col',
      'gap-9',
      'sm:gap-10',
      'lg:flex-row',
      'lg:items-start',
      'lg:gap-7',
    ]);
  });
});
