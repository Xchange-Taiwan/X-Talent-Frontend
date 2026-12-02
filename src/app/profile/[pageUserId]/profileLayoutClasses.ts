/**
 * Page geometry shared by ProfilePageUI and its loading skeletons so the
 * skeleton and the loaded page use the same box (Design Hub public-profile /
 * mentee-profile, #1006).
 *
 * - Page: max 1160px with 32px side padding (24px <= 1023px, 20px <= 767px),
 *   so the content is 1096px wide at 1280px.
 * - xl and up: 688px main column + 48px gap + 360px side column; the side
 *   card's right edge lines up with the summary bar.
 */
export const PROFILE_PAGE_CONTAINER_CLASS_NAME =
  'mx-auto mb-20 w-full max-w-[1160px] px-5 md:px-6 lg:px-8';

/**
 * Header grid: avatar | name + job title | actions. Below md the name moves to
 * its own row under the avatar and the actions stay beside the avatar.
 * The avatar overlaps the cover by 36px (42px from md), which puts the name
 * 10px below the cover on desktop.
 */
export const PROFILE_HEADER_GRID_CLASS_NAME =
  'relative -mt-9 grid grid-cols-[88px_minmax(0,1fr)] gap-4 pb-6 md:-mt-[42px] md:grid-cols-[96px_minmax(0,1fr)_auto] md:gap-5 lg:grid-cols-[112px_minmax(0,1fr)_auto] lg:gap-6';

export const PROFILE_AVATAR_FRAME_CLASS_NAME =
  'border-background-white bg-background-white relative size-[88px] shrink-0 overflow-hidden rounded-full border-4 md:size-24 lg:size-28';

export const PROFILE_IDENTITY_CLASS_NAME =
  'col-span-2 row-start-2 min-w-0 md:col-span-1 md:col-start-2 md:row-start-1 md:pt-[52px]';

export const PROFILE_HEADER_ACTIONS_CLASS_NAME =
  'col-start-2 row-start-1 flex items-center gap-3 self-start justify-self-end pt-11 md:col-start-3 md:pt-14';

export const PROFILE_COLUMNS_CLASS_NAME =
  'flex flex-col gap-9 pt-6 md:pt-8 xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start xl:gap-12';

export const PROFILE_MAIN_COLUMN_CLASS_NAME = 'w-full min-w-0';

export const PROFILE_SIDE_COLUMN_CLASS_NAME =
  'w-full min-w-0 md:max-w-[695px] xl:max-w-none';

/**
 * Tabs row spacing shared by the tab list and its skeleton: inset 20px and
 * 8px from the top below md (Design Hub .xt-profile-nav padding 8px 20px).
 */
const PROFILE_TABS_ROW_SPACING_CLASS_NAME = 'px-5 pt-2 md:px-0 md:pt-0';

/** Mentor 簡介 / 評價 tabs: 48px tall triggers, 32px above content (28px below md). */
export const PROFILE_TABS_LIST_CLASS_NAME = `border-background-border flex h-auto justify-start gap-8 rounded-none border-b bg-transparent p-0 ${PROFILE_TABS_ROW_SPACING_CLASS_NAME}`;

export const PROFILE_TABS_CONTENT_CLASS_NAME = 'mt-7 md:mt-8';

/** Height of the 簡介 / 評價 tab row, shared by the triggers and the skeleton. */
export const PROFILE_TABS_ROW_HEIGHT_CLASS_NAME = 'h-12';

/** 14px / 500 tab trigger with a 2px brand-700 underline when active. */
export const PROFILE_TABS_TRIGGER_CLASS_NAME = `text-text-secondary hover:text-text-primary data-[state=active]:border-brand-700 data-[state=active]:text-brand-700 -mb-px ${PROFILE_TABS_ROW_HEIGHT_CLASS_NAME} rounded-none border-b-2 border-transparent bg-transparent px-1 py-0 text-sm leading-5 font-medium shadow-none data-[state=active]:bg-transparent data-[state=active]:shadow-none`;

/** Tabs row placeholder in the loading skeleton (same box as the tab list). */
export const PROFILE_TABS_SKELETON_CLASS_NAME = `border-background-border flex gap-8 border-b ${PROFILE_TABS_ROW_SPACING_CLASS_NAME}`;

/** One placeholder tab: same height and -1px overlap as a real trigger. */
export const PROFILE_TABS_SKELETON_ITEM_CLASS_NAME = `-mb-px flex ${PROFILE_TABS_ROW_HEIGHT_CLASS_NAME} items-center px-1`;

/** Booking calendar card shell, shared by the loaded card and ScheduleSkeleton. */
export const PROFILE_SCHEDULE_CARD_CLASS_NAME =
  'border-background-border bg-background-white w-full rounded-2xl border p-5 shadow-sm';
