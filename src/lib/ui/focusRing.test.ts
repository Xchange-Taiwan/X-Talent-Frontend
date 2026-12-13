import { expect, test } from 'vitest';

import { cn } from '../utils';
import {
  FOCUS_CONTAINER_RING_CLASSES,
  FOCUS_CONTAINER_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_CLASSES,
  FOCUS_RING_DELEGATED_CLASSES,
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_STRONG_COLOR_CLASSES,
  FOCUS_WITHIN_RING_CLASSES,
  FOCUS_WITHIN_RING_INSET_CLASSES,
  FOCUS_WITHIN_RING_NO_OFFSET_CLASSES,
  GROUP_FOCUS_RING_CLASSES,
} from './focusRing';

test('focus ring constants export correct Tailwind classes', () => {
  expect(FOCUS_RING_CLASSES).toContain('focus-visible:ring-2');
  expect(FOCUS_RING_CLASSES).toContain('focus-visible:ring-ring');
  expect(FOCUS_RING_CLASSES).toContain('focus-visible:ring-offset-2');
  expect(FOCUS_RING_CLASSES).toContain('focus-visible:outline-none');

  expect(FOCUS_RING_NO_OFFSET_CLASSES).toContain('focus-visible:ring-2');
  expect(FOCUS_RING_NO_OFFSET_CLASSES).toContain('focus-visible:ring-offset-0');

  expect(GROUP_FOCUS_RING_CLASSES).toContain('group-focus-visible:ring-2');
  expect(GROUP_FOCUS_RING_CLASSES).toContain('group-focus-visible:ring-ring');

  expect(FOCUS_WITHIN_RING_CLASSES).toContain('has-[:focus-visible]:ring-2');
  expect(FOCUS_WITHIN_RING_CLASSES).toContain('has-[:focus-visible]:ring-ring');
  expect(FOCUS_WITHIN_RING_CLASSES).toContain(
    'has-[:focus-visible]:ring-offset-2'
  );
  expect(FOCUS_WITHIN_RING_CLASSES).not.toContain('focus-within:');

  expect(FOCUS_WITHIN_RING_NO_OFFSET_CLASSES).toContain(
    'has-[:focus-visible]:ring-2'
  );
  expect(FOCUS_WITHIN_RING_NO_OFFSET_CLASSES).toContain(
    'has-[:focus-visible]:ring-ring'
  );
  expect(FOCUS_WITHIN_RING_NO_OFFSET_CLASSES).toContain(
    'has-[:focus-visible]:ring-offset-0'
  );
  expect(FOCUS_WITHIN_RING_NO_OFFSET_CLASSES).not.toContain('focus-within:');

  expect(FOCUS_CONTAINER_RING_CLASSES).toContain(
    'has-[input:focus-visible]:ring-2'
  );
  expect(FOCUS_CONTAINER_RING_CLASSES).toContain(
    'has-[input:focus-visible]:ring-ring'
  );
  expect(FOCUS_CONTAINER_RING_CLASSES).toContain(
    'has-[input:focus-visible]:ring-offset-2'
  );
});

test('cn() correctly merges focus ring classes with custom overrides', () => {
  const merged = cn(FOCUS_RING_CLASSES, 'focus-visible:ring-destructive');
  // Tailwind Merge should replace 'focus-visible:ring-ring' with 'focus-visible:ring-destructive'
  expect(merged).toContain('focus-visible:ring-destructive');
  expect(merged).not.toContain('focus-visible:ring-ring');
  expect(merged).toContain('focus-visible:ring-2');
});

test('FOCUS_RING_STRONG_COLOR_CLASSES recolours a focus ring to brand-700 (#1010)', () => {
  expect(FOCUS_RING_STRONG_COLOR_CLASSES).toBe('focus-visible:ring-brand-700');
  expect(
    cn(FOCUS_RING_NO_OFFSET_CLASSES, FOCUS_RING_STRONG_COLOR_CLASSES)
  ).toBe(
    'focus-visible:ring-2 focus-visible:ring-offset-0 focus-visible:outline-none focus-visible:ring-brand-700'
  );
});

test('FOCUS_CONTAINER_RING_NO_OFFSET_CLASSES: one ring on the container, no white offset band (#1010)', () => {
  const classes = FOCUS_CONTAINER_RING_NO_OFFSET_CLASSES.split(' ');
  expect(classes).toContain('has-[input:focus-visible]:ring-2');
  expect(classes).toContain('has-[input:focus-visible]:ring-ring');
  expect(classes).toContain('has-[input:focus-visible]:ring-offset-0');
  expect(classes).toContain('has-[input:focus-visible]:outline-none');
  expect(classes).not.toContain('has-[input:focus-visible]:ring-offset-2');
});

test('FOCUS_WITHIN_RING_INSET_CLASSES: one inset brand-700 ring on the row, no offset band (#1014)', () => {
  const classes = FOCUS_WITHIN_RING_INSET_CLASSES.split(' ');
  expect(classes).toContain('has-[:focus-visible]:ring-2');
  expect(classes).toContain('has-[:focus-visible]:ring-brand-700');
  expect(classes).toContain('has-[:focus-visible]:ring-inset');
  expect(classes).toContain('has-[:focus-visible]:outline-none');
  expect(FOCUS_WITHIN_RING_INSET_CLASSES).not.toContain('ring-offset');
});

test("FOCUS_RING_DELEGATED_CLASSES removes a control's own ring through cn() (#1014)", () => {
  const merged = cn(FOCUS_RING_CLASSES, FOCUS_RING_DELEGATED_CLASSES);
  expect(merged).toContain('focus-visible:ring-0');
  expect(merged).toContain('focus-visible:ring-offset-0');
  expect(merged).not.toMatch(/(^|\s)focus-visible:ring-2(\s|$)/);
  expect(merged).not.toMatch(/(^|\s)focus-visible:ring-offset-2(\s|$)/);
});
