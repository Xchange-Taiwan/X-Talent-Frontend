import { describe, expect, it } from 'vitest';

import { cn } from '@/lib/utils';

import {
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_STRONG_COLOR_CLASSES,
} from './focusRing';
import {
  FORM_COMBOBOX_TRIGGER_CLASSES,
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_CONTROL_HEIGHT_CLASSES,
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_TEXT_TRACKING_CLASSES,
  resolveFormTextTracking,
} from './formControl';
import { INVALID_BORDER_CLASSES } from './invalidStyles';

describe('form control classes (Bonny 12/02 Q10, #1010)', () => {
  it('16px radius, #76808F border, #474D57 text, 16px on mobile / 14px from md', () => {
    const classes = FORM_CONTROL_SURFACE_CLASSES.split(' ');
    expect(classes).toEqual(
      expect.arrayContaining([
        'rounded-2xl',
        'border',
        'border-text-tertiary',
        'text-text-secondary',
        'text-base',
        'md:text-sm',
      ])
    );
  });

  it('keeps the #1005 invalid red border (hover included)', () => {
    for (const cls of INVALID_BORDER_CLASSES.split(' ')) {
      expect(FORM_CONTROL_SURFACE_CLASSES.split(' ')).toContain(cls);
    }
  });

  it('48px tall on mobile, 44px from md', () => {
    expect(FORM_CONTROL_HEIGHT_CLASSES).toBe('h-12 md:h-11');
  });

  it('focus is one 2px brand-700 ring with no offset', () => {
    expect(FORM_CONTROL_FOCUS_CLASSES.split(' ')).toEqual(
      expect.arrayContaining([
        'focus-visible:ring-2',
        'focus-visible:ring-brand-700',
        'focus-visible:ring-offset-0',
      ])
    );
  });

  it('maps tracking to 5% (0.05em) for Chinese text and normal otherwise', () => {
    expect(FORM_TEXT_TRACKING_CLASSES.wide).toBe('tracking-[0.05em]');
    expect(FORM_TEXT_TRACKING_CLASSES.normal).toBe('tracking-normal');
  });
});

describe('resolveFormTextTracking', () => {
  it('defaults to 5% tracking for Chinese UI text', () => {
    expect(resolveFormTextTracking({})).toBe('wide');
    expect(resolveFormTextTracking({ type: 'text' })).toBe('wide');
    expect(resolveFormTextTracking({ type: 'search' })).toBe('wide');
    expect(resolveFormTextTracking({ autoComplete: 'off' })).toBe('wide');
  });

  it.each(['email', 'url', 'tel', 'password', 'number', 'EMAIL'])(
    'keeps normal tracking for type=%s',
    (type) => {
      expect(resolveFormTextTracking({ type })).toBe('normal');
    }
  );

  it.each(['url', 'email', 'tel', 'numeric', 'decimal'])(
    'keeps normal tracking for inputMode=%s (e.g. the profile link fields)',
    (inputMode) => {
      expect(resolveFormTextTracking({ type: 'text', inputMode })).toBe(
        'normal'
      );
    }
  );

  it.each([
    'name',
    'given-name',
    'family-name',
    'nickname',
    'username',
    'email',
    'url',
    'tel',
    'current-password',
    'new-password',
    'section-a shipping name',
  ])('keeps normal tracking for autoComplete="%s"', (autoComplete) => {
    expect(resolveFormTextTracking({ type: 'text', autoComplete })).toBe(
      'normal'
    );
  });

  it('does not treat other autocomplete tokens containing "name" as a name field', () => {
    expect(resolveFormTextTracking({ autoComplete: 'organization' })).toBe(
      'wide'
    );
    expect(resolveFormTextTracking({ autoComplete: 'nameplate' })).toBe('wide');
  });

  it('lets an explicit tracking prop win over the inferred value', () => {
    expect(resolveFormTextTracking({ tracking: 'normal', type: 'text' })).toBe(
      'normal'
    );
    expect(resolveFormTextTracking({ tracking: 'wide', type: 'email' })).toBe(
      'wide'
    );
  });
});

describe('shared focus ring and combobox trigger (#1010 AI review)', () => {
  it('FORM_CONTROL_FOCUS_CLASSES builds on FOCUS_RING_NO_OFFSET_CLASSES with a brand-700 ring', () => {
    const classes = FORM_CONTROL_FOCUS_CLASSES.split(' ');
    for (const cls of FOCUS_RING_NO_OFFSET_CLASSES.split(' ')) {
      if (cls === 'focus-visible:ring-ring') continue; // recoloured below
      expect(classes).toContain(cls);
    }
    expect(classes).toContain('focus-visible:ring-brand-700');
    expect(classes).not.toContain('focus-visible:ring-ring');
    // Derived from the shared focus-ring constant, not re-written.
    expect(FORM_CONTROL_FOCUS_CLASSES).toBe(
      cn(FOCUS_RING_NO_OFFSET_CLASSES, FOCUS_RING_STRONG_COLOR_CLASSES)
    );
  });

  it('FORM_COMBOBOX_TRIGGER_CLASSES gives a Button trigger the shared field look', () => {
    const classes = FORM_COMBOBOX_TRIGGER_CLASSES.split(' ');
    expect(classes).toEqual(
      expect.arrayContaining([
        'w-full',
        'justify-between',
        'px-3',
        'font-normal',
        'rounded-2xl',
        'border-text-tertiary',
        'text-base',
        'md:text-sm',
        'h-12',
        'md:h-11',
        'focus-visible:ring-brand-700',
        'focus-visible:ring-offset-0',
        'tracking-[0.05em]',
        'hover:bg-background-white',
        'hover:text-text-secondary',
      ])
    );
  });
});
