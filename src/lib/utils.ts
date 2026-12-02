import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

import { fontSizes } from '@/design/tokens/font-size';

/**
 * Register the theme's custom font sizes (`src/design/tokens/font-size.ts`)
 * with tailwind-merge. Otherwise `text-13` is read as a text colour and
 * merging drops the real colour class it "conflicts" with (or keeps
 * `text-sm` next to it).
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: Object.keys(fontSizes) }],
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
