/**
 * Shared section rhythm for the mentor and mentee profile pages (Design Hub
 * `.xt-profile-block`, #1006).
 *
 * - Every section after the first: 1px `background-border` (#E6E8EA) divider,
 *   36px margin + 32px padding (28px + 28px at 767px and below).
 *   Matches the mentor public page (`?scene=public-plans`, #1009 Q8).
 * - Section h2: 20px / 28px bold (18px / 26px below md), 20px above content.
 */
export const PROFILE_SECTION_DIVIDER_CLASS_NAME =
  'border-background-border mt-7 border-t pt-7 md:mt-9 md:pt-8';

export const PROFILE_SECTION_HEADING_CLASS_NAME =
  'text-text-primary mb-5 text-lg leading-[26px] font-bold md:text-xl md:leading-7';

export interface ProfileSectionDividers {
  /** Class for the next rendered block: none for the first, the divider after. */
  (): string | undefined;
  /** Counts a block that keeps its own spacing (no divider) as rendered. */
  markRendered(): void;
}

/**
 * Divider lines sit only between consecutive rendered blocks (#1009 Q8,
 * mentor public page `.xt-profile-block + .xt-profile-block`): none above the
 * first block, none left dangling when an earlier block is hidden. Create one
 * per render and call it once per rendered block, in order.
 */
export function createProfileSectionDividers(): ProfileSectionDividers {
  let renderedBefore = false;
  const next = (() => {
    const className = renderedBefore
      ? PROFILE_SECTION_DIVIDER_CLASS_NAME
      : undefined;
    renderedBefore = true;
    return className;
  }) as ProfileSectionDividers;
  next.markRendered = () => {
    renderedBefore = true;
  };
  return next;
}
