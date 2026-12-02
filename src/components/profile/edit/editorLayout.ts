/**
 * Layout classes of the single-page profile editor (`/profile/[id]/edit`,
 * Design Hub `mentee-edit`, #1007). Shared by `edit/container.tsx` and the
 * `ProfileEditPage` story so the story cannot drift from the page.
 */

/**
 * Chapter targets clear the fixed site header plus the announcement banner:
 * on mobile also the sticky horizontal chapter strip (80px), on desktop a
 * 30px breathing gap.
 */
export const CHAPTER_SCROLL_MARGIN =
  'scroll-mt-[calc(var(--header-height,70px)_+_80px_+_var(--banner-height,0px))] lg:scroll-mt-[calc(var(--header-height,70px)_+_30px_+_var(--banner-height,0px))]';

/** 1160px frame with 32px side padding (1096px content) on desktop. */
export const PROFILE_EDIT_SHELL_CLASSES =
  'mx-auto flex max-w-[1160px] flex-col px-5 pb-10 sm:px-6 lg:flex-row lg:items-start lg:gap-12 lg:px-8 lg:pt-8 lg:pb-16';

/** 105deg cover, 12px radius, 72px tall (48px on small screens). */
export const PROFILE_EDIT_COVER_CLASSES =
  'bg-profile-edit-cover h-12 w-full rounded-xl sm:h-[72px]';

/** Avatar and name on one row at every width (64px / 88px avatar). */
export const PROFILE_EDIT_IDENTITY_CLASSES =
  'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 pt-5 pb-7 sm:gap-x-7 sm:pt-6';

/** Name input: 20px / 500, 52px tall, .02em tracking (16px / 48px mobile). */
export const PROFILE_EDIT_NAME_INPUT_CLASSES =
  'h-auto min-h-[48px] px-2.5 py-2.5 text-base font-medium tracking-[0.02em] sm:min-h-[52px] sm:px-3.5 sm:text-xl md:text-xl';

/** Inline field titles: 600 (姓名 500), counters in text-secondary. */
export const PROFILE_EDIT_FIELD_TITLE_CLASSES = 'font-semibold';
export const PROFILE_EDIT_NAME_TITLE_CLASSES = 'font-medium';
export const PROFILE_EDIT_COUNTER_CLASSES = 'text-text-secondary';
