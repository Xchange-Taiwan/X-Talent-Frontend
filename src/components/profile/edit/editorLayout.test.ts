import { describe, expect, it } from 'vitest';

import {
  CHAPTER_NAV_STICKY_CLASSES,
  CHAPTER_SCROLL_MARGIN,
} from './editorLayout';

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

  it('offsets the chapter scroll targets by the shared --header-height', () => {
    const classes = CHAPTER_SCROLL_MARGIN.split(' ');
    expect(classes).toEqual([
      'scroll-mt-[calc(var(--header-height)_+_80px_+_var(--banner-height,0px))]',
      'lg:scroll-mt-[calc(var(--header-height)_+_30px_+_var(--banner-height,0px))]',
    ]);
    expect(CHAPTER_SCROLL_MARGIN).not.toContain('70px');
  });
});
