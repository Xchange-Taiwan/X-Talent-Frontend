import { describe, expect, it } from 'vitest';

import {
  createProfileSectionDividers,
  PROFILE_SECTION_DIVIDER_CLASS_NAME,
} from './profileSectionStyles';

describe('createProfileSectionDividers (#1009 Q8)', () => {
  it('returns no divider for the first rendered block and the divider for every later one', () => {
    const next = createProfileSectionDividers();

    expect(next()).toBeUndefined();
    expect(next()).toBe(PROFILE_SECTION_DIVIDER_CLASS_NAME);
    expect(next()).toBe(PROFILE_SECTION_DIVIDER_CLASS_NAME);
  });

  it('lets a block count as rendered without taking a divider, so the block after it still gets one', () => {
    const next = createProfileSectionDividers();

    next.markRendered();
    expect(next()).toBe(PROFILE_SECTION_DIVIDER_CLASS_NAME);
  });

  it('starts every page render from scratch', () => {
    createProfileSectionDividers()();
    expect(createProfileSectionDividers()()).toBeUndefined();
  });

  it('uses the 1px background-border line with 36/32px spacing (28/28px below md) measured on the mentor public page', () => {
    expect(PROFILE_SECTION_DIVIDER_CLASS_NAME.split(' ')).toEqual(
      expect.arrayContaining([
        'border-background-border',
        'border-t',
        'mt-7',
        'pt-7',
        'md:mt-9',
        'md:pt-8',
      ])
    );
  });
});
