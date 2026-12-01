import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Custom font sizes from `tailwind.config.js` (`theme.extend.fontSize`).
 * Without registering them, tailwind-merge reads `text-13` as a text colour
 * and drops the real colour class it "conflicts" with (or keeps `text-sm`
 * next to it), so `cn('text-text-primary', 'text-13')` lost its colour.
 */
export const CUSTOM_FONT_SIZE_KEYS = [
  '11',
  '13',
  '14',
  '18',
  '28',
  '32',
  '36',
] as const;

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: [...CUSTOM_FONT_SIZE_KEYS] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Converts an enum object into an array of { value, label } options for use in dropdowns.
 */
export function enumToOptionsArray(
  enumObj: Record<string, string>
): { value: string; label: string }[] {
  return Object.keys(enumObj).map((key) => ({
    value: key,
    label: enumObj[key],
  }));
}
