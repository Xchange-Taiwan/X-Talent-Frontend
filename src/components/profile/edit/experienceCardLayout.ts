/**
 * Layout of the work / education entry cards (`JobExperienceSection`,
 * `EducationSection`). Shared by the profile editor (`/profile/[id]/edit`,
 * Design Hub `mentee-edit`, #1007) AND the onboarding wizards (#1005), which
 * render the same sections, so a change here shows up in both.
 */

import { SELECT_FIELD_ITEM_CLASSES } from './Fields';

/**
 * One field (label + control + message) inside an experience card. The same
 * flex-gap item as `SelectField` (`SELECT_FIELD_ITEM_CLASSES`), so a nested
 * SelectField and a plain field line up: Radix Select appends a visually
 * hidden native <select>, so `space-y` gave every select an extra 8px bottom
 * margin and made the rows uneven (#1005).
 */
export const EXPERIENCE_CARD_ITEM_CLASSES = SELECT_FIELD_ITEM_CLASSES;

/**
 * Work / education entry card: white surface, hairline border, soft shadow
 * (#1007).
 */
export const EXPERIENCE_CARD_CLASSES =
  'border-background-border bg-background-white mb-4 rounded-xl border p-4 shadow-experience-card sm:p-5';

/**
 * Grid holding the fields of an experience / education card. One grid with a
 * single row gap keeps the vertical rhythm even on mobile, where the old
 * per-row margins stacked to 19–35px gaps (#1005).
 */
export const EXPERIENCE_CARD_FIELDS_CLASSES =
  'grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2';

/** Inputs and select triggers inside a card: 44px tall, 8px radius (#1007). */
export const EXPERIENCE_CARD_CONTROL_CLASSES =
  'min-h-[44px] rounded-lg focus-visible:ring-offset-0';
