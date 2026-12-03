import {
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_STRONG_COLOR_CLASSES,
} from '@/lib/ui/focusRing';
import { INVALID_BORDER_CLASSES } from '@/lib/ui/invalidStyles';
import { cn } from '@/lib/utils';

/**
 * Shared look of the site's form controls (Bonny 12/02 Q10, X-Tracker #1010):
 * `Input`, `Textarea`, `SelectTrigger` and the combobox trigger buttons in
 * `profile/edit/Fields.tsx` all compose these constants so a field looks the
 * same whatever element renders it.
 *
 * - 16px radius (`rounded-2xl`), 1px `#76808F` border (`text-tertiary`
 *   token), `#474D57` text (`text-secondary` token).
 * - Keyboard focus: one 2px dark-teal ring (`brand-700`, `#1A7A7A`) sitting
 *   right on the border - no white offset band, so it never reads as a
 *   double ring or gets clipped by an `overflow-hidden` parent.
 * - Validation error: red border while `aria-invalid="true"`, hover included
 *   (#1005, see `INVALID_BORDER_CLASSES`).
 * - Mobile: 16px text (also stops iOS zooming into the field); from `md` up
 *   the design's 14px.
 *
 * Overriding size: height and font size are responsive (`h-12 md:h-11`,
 * `text-base md:text-sm`). tailwind-merge only replaces a class with the
 * same variant, so a caller's `h-12` / `text-base` / `h-auto` leaves the
 * `md:` default in place and the control shrinks on desktop. A caller that
 * overrides height or font size must override the `md:` variant too, e.g.
 * `h-12 md:h-12 text-base md:text-base` (time selects in
 * `SlotFormControls.tsx`) or `h-auto md:h-auto` (profile-edit name input).
 *
 * Ref: https://github.com/Xchange-Taiwan/X-Talent-Tracker/issues/1010
 */
export const FORM_CONTROL_SURFACE_CLASSES = [
  'rounded-2xl border border-text-tertiary text-text-secondary text-base md:text-sm placeholder:text-text-tertiary',
  'disabled:cursor-not-allowed disabled:opacity-50',
  INVALID_BORDER_CLASSES,
].join(' ');

/**
 * Single-line controls: 48px tall on mobile, 44px from `md` up. Callers that
 * change the height must also set the `md:` height (see above).
 */
export const FORM_CONTROL_HEIGHT_CLASSES = 'h-12 md:h-11';

/**
 * Focus ring for form controls: the shared `FOCUS_RING_NO_OFFSET_CLASSES`
 * (2px, offset 0) recoloured to `brand-700` (`FOCUS_RING_STRONG_COLOR_CLASSES`).
 * Callers that add `focus-visible:ring-offset-0` themselves keep working (it
 * is the same value).
 */
export const FORM_CONTROL_FOCUS_CLASSES = cn(
  FOCUS_RING_NO_OFFSET_CLASSES,
  FOCUS_RING_STRONG_COLOR_CLASSES
);

/**
 * Letter-spacing rule (Bonny 12/02 Q10): Chinese UI text gets 5% tracking
 * (`0.05em`, i.e. 0.7px at 14px / 0.8px at 16px); English-only values such as
 * names, e-mail addresses and URLs keep the normal spacing so they read like
 * the text people typed.
 *
 * - `wide`: the default for Chinese-language fields.
 * - `normal`: names, e-mail, URL, phone, password, numbers.
 */
export type FormTextTracking = 'wide' | 'normal';

export const FORM_TEXT_TRACKING_CLASSES: Record<FormTextTracking, string> = {
  wide: 'tracking-[0.05em]',
  normal: 'tracking-normal',
};

const NORMAL_TRACKING_TYPES = new Set([
  'email',
  'url',
  'tel',
  'password',
  'number',
]);

const NORMAL_TRACKING_INPUT_MODES = new Set([
  'email',
  'url',
  'tel',
  'numeric',
  'decimal',
]);

/**
 * `autocomplete` tokens that mark a name / e-mail / URL / phone / credential
 * value (https://html.spec.whatwg.org/#autofill-field). The sign-up name and
 * profile name fields already declare `autoComplete="name"`, and the LinkedIn
 * field `autoComplete="url"`, so they get normal spacing without extra props.
 */
const NORMAL_TRACKING_AUTOCOMPLETE =
  /(^|\s)(name|given-name|additional-name|family-name|nickname|username|email|url|photo|tel|tel-[a-z-]+|current-password|new-password|one-time-code)(\s|$)/;

export interface FormTextTrackingInput {
  /** Explicit choice from the caller; wins over the inferred value. */
  tracking?: FormTextTracking;
  type?: string;
  inputMode?: string;
  autoComplete?: string;
}

/**
 * Decides the letter-spacing of a text control from what it holds: an
 * explicit `tracking` prop wins; otherwise e-mail / URL / phone / password /
 * number inputs (by `type`, `inputMode` or `autoComplete`) and name fields
 * (`autoComplete="name"` etc.) keep normal spacing, everything else is
 * Chinese UI text with 5% tracking.
 */
export function resolveFormTextTracking({
  tracking,
  type,
  inputMode,
  autoComplete,
}: FormTextTrackingInput): FormTextTracking {
  if (tracking) return tracking;
  if (type && NORMAL_TRACKING_TYPES.has(type.toLowerCase())) return 'normal';
  if (inputMode && NORMAL_TRACKING_INPUT_MODES.has(inputMode.toLowerCase())) {
    return 'normal';
  }
  if (
    autoComplete &&
    NORMAL_TRACKING_AUTOCOMPLETE.test(autoComplete.toLowerCase())
  ) {
    return 'normal';
  }
  return 'wide';
}

/**
 * Trigger button of a searchable combobox (`ComboboxField`, the education
 * 「學校名稱」 picker in `profile/edit`). It is an outline `Button`, not
 * `SelectTrigger`, so it takes the shared field look itself: Q10 radius /
 * border / text / height / focus ring, 12px side padding, 5% tracking and the
 * #1005 invalid border. Pair it with a `ChevronDown` and a
 * `text-text-tertiary` placeholder span.
 */
export const FORM_COMBOBOX_TRIGGER_CLASSES = cn(
  'hover:bg-background-white hover:text-text-secondary w-full justify-between px-3 py-2 font-normal',
  FORM_CONTROL_SURFACE_CLASSES,
  FORM_CONTROL_HEIGHT_CLASSES,
  FORM_CONTROL_FOCUS_CLASSES,
  FORM_TEXT_TRACKING_CLASSES.wide
);
