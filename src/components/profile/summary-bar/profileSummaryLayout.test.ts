import { describe, expect, it } from 'vitest';

import {
  getSummaryCellClassName,
  getSummaryGridClassName,
  SUMMARY_LOCATION_VALUE_CLASS_NAME,
  SUMMARY_UNIT_CLASS_NAME,
  SUMMARY_VALUE_CLASS_NAME,
} from './profileSummaryLayout';

const classesOf = (value: string) => value.split(/\s+/).filter(Boolean);

describe('profileSummaryLayout (#1006)', () => {
  it('always lays cells out in two columns on mobile and one row of N columns from md', () => {
    for (const total of [2, 3, 4]) {
      const classes = classesOf(getSummaryGridClassName(total));
      expect(classes).toContain('grid-cols-2');
      expect(classes).toContain(`md:grid-cols-${total}`);
      expect(classes).toEqual(
        expect.arrayContaining([
          'py-4',
          'gap-y-4',
          'md:py-[18px]',
          'md:gap-y-0',
        ])
      );
    }
  });

  it('puts the third cell on its own mobile row with a top divider and no left divider (mentee 探索方向)', () => {
    const third = classesOf(getSummaryCellClassName(2, 3));
    expect(third).toEqual(
      expect.arrayContaining(['border-t', 'pt-4', 'md:border-t-0', 'md:pt-0'])
    );
    expect(third).not.toContain('border-l');
    expect(third).not.toContain('col-span-2');
    expect(third).toEqual(
      expect.arrayContaining(['md:border-l', 'md:pl-[22px]', 'md:pr-0'])
    );
  });

  it('keeps the value colour next to the registered text-22 size after cn()', () => {
    expect(classesOf(SUMMARY_VALUE_CLASS_NAME)).toEqual(
      expect.arrayContaining([
        'text-text-primary',
        'text-22',
        'md:text-2xl',
        'font-semibold',
      ])
    );
    expect(classesOf(SUMMARY_LOCATION_VALUE_CLASS_NAME)).toEqual(
      expect.arrayContaining(['text-text-primary', 'text-22', 'font-normal'])
    );
  });

  it('adds a mobile left divider only to the second column and a md left divider to every cell after the first', () => {
    const first = classesOf(getSummaryCellClassName(0, 4));
    expect(first).not.toContain('border-l');
    expect(first).not.toContain('md:border-l');
    expect(first).toContain('md:pl-0');

    const second = classesOf(getSummaryCellClassName(1, 4));
    expect(second).toEqual(
      expect.arrayContaining([
        'border-l',
        'pl-4',
        'md:pl-[22px]',
        'md:pr-[22px]',
      ])
    );
    expect(second).not.toContain('border-t');

    const fourth = classesOf(getSummaryCellClassName(3, 4));
    expect(fourth).toEqual(
      expect.arrayContaining(['border-l', 'border-t', 'pt-4', 'md:pr-0'])
    );
  });

  it('gives the unit text (/ 10, 場, 個職位方向) the 28px value line-height below md and keeps 14px / 20px from md (#1011)', () => {
    const unit = classesOf(SUMMARY_UNIT_CLASS_NAME);
    expect(unit).toEqual(
      expect.arrayContaining(['text-sm', 'leading-7', 'md:leading-5'])
    );
    // Same mobile line-height as the big number next to it.
    expect(classesOf(SUMMARY_VALUE_CLASS_NAME)).toContain('leading-7');
    // The big number is unchanged.
    expect(classesOf(SUMMARY_VALUE_CLASS_NAME)).toEqual(
      expect.arrayContaining(['text-22', 'md:text-2xl', 'md:leading-[30px]'])
    );
  });
});
