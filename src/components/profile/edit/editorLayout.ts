/**
 * Layout classes of the single-page profile editor (`/profile/[id]/edit`,
 * Design Hub `mentee-edit`, #1007). Shared by `edit/container.tsx` and the
 * `ProfileEditPage` story so the story cannot drift from the page.
 */

/** id of the editor <form>; the header and save-bar submit buttons target it. */
export const EDIT_PROFILE_FORM_ID = 'edit-profile-form';

/*
 * The fixed site header height comes from `--header-height` on :root
 * (src/styles/global.css), the single source shared with Header.tsx,
 * layout.tsx, toast.tsx and the onboarding stepper (#1003). The sticky
 * nav below reads it rather than repeating the 70px value. Chapter jumps and
 * keyboard focus clear the sticky chrome through the scroll margins below
 * (measured by `useEditorScrollMargins`, so no px constant here).
 */

/**
 * Scroll margins of every control in the editor content, from the CSS
 * variables `useEditorScrollMargins` publishes on the content wrapper: a
 * control scrolled into view (Tab / Shift+Tab, chapter jump) stays below the
 * header + banner + 390 chapter strip and above the save bar (#1007, WCAG
 * 2.4.11). Applied to the content only, so the sticky nav and save bar can
 * be tabbed through without the page jumping.
 */
export const EDITOR_CONTENT_SCROLL_MARGIN_CLASSES =
  '[&_*]:scroll-mt-[var(--editor-scroll-margin-top,0px)] [&_*]:scroll-mb-[var(--editor-scroll-margin-bottom,0px)]';

/**
 * Sticky top of the chapter nav: right under the fixed site header on
 * mobile (horizontal strip), 30px below it on desktop (152px column), plus the
 * announcement banner when it shows.
 */
export const CHAPTER_NAV_STICKY_CLASSES =
  'sticky top-[calc(var(--header-height)_+_var(--banner-height,0px))] lg:top-[calc(var(--header-height)_+_30px_+_var(--banner-height,0px))]';

/** 1160px frame with 32px side padding (1096px content) on desktop. */
export const PROFILE_EDIT_SHELL_CLASSES =
  'mx-auto flex max-w-[1160px] flex-col px-5 pb-10 sm:px-6 lg:flex-row lg:items-start lg:gap-12 lg:px-8 lg:pt-8 lg:pb-16';

/** 105deg cover, 12px radius, 72px tall (48px on small screens). */
export const PROFILE_EDIT_COVER_CLASSES =
  'bg-profile-edit-cover h-12 w-full rounded-xl sm:h-[72px]';

/** Avatar and name on one row at every width (64px / 88px avatar). */
export const PROFILE_EDIT_IDENTITY_CLASSES =
  'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 pt-5 pb-7 sm:gap-x-7 sm:pt-6';

/**
 * Name input: 20px / 500, 52px tall, .02em tracking (16px / 48px mobile).
 * `md:h-auto` overrides the shared Input's `md:h-11` (#1010); the min
 * height sets the size.
 */
export const PROFILE_EDIT_NAME_INPUT_CLASSES =
  'text-text-primary h-auto md:h-auto min-h-[48px] px-2.5 py-2.5 text-base font-medium tracking-[0.02em] sm:min-h-[52px] sm:px-3.5 sm:text-xl md:text-xl';

/** Inline field titles: 600 (姓名 500), counters in text-secondary. */
export const PROFILE_EDIT_FIELD_TITLE_CLASSES = 'font-semibold';
export const PROFILE_EDIT_NAME_TITLE_CLASSES = 'font-medium';
export const PROFILE_EDIT_COUNTER_CLASSES = 'text-text-secondary';

/**
 * Gap from the 地區 / 經驗 / 產業 titles to their selects: 12px on mobile,
 * 16px from `sm` (Design Hub `.xt-field-heading`). 姓名 keeps 8px.
 */
export const PROFILE_EDIT_FIELD_HEADER_CLASSES = 'mb-3 sm:mb-4';

/**
 * Two-column row of the profile editor (Design Hub `mentee-edit`, #1007):
 * 164px label column and 28px gap on desktop. Stacked below `lg`, the title
 * sits 36px above its first control (40px from `sm`), as measured in the
 * Design Hub at 390 / 768. Shared by the mentee and mentor editors.
 */
export const EDITOR_ROW_CLASSES =
  'flex flex-col gap-9 sm:gap-10 lg:flex-row lg:items-start lg:gap-7';
export const EDITOR_LABEL_COLUMN_CLASSES = 'lg:w-[164px] lg:shrink-0';
/** Editor row label: 14px / 600. */
export const EDITOR_LABEL_TEXT_CLASSES =
  'text-text-primary text-sm leading-[1.6] font-semibold';

/**
 * Field label inside an experience / education card and the personal-link
 * list of the profile editor: 13px / 500, ~9px above the control (#1007).
 */
export const EDITOR_FIELD_LABEL_CLASSES =
  'text-text-primary block text-13 leading-[1.6] font-medium';
