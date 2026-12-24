import type { FC } from 'react';

/**
 * One-line footer for the onboarding wizards (#1020, Bonny's prototype): just
 * 「© X-Talent」 on a #F5F5F5 strip under the #F8FAFB page (#1060), with no
 * links, so the whole page is one screen tall. Its height is
 * `--onboarding-footer-height` (global.css), equal to the header, so the
 * wizard card centres in the viewport.
 */
export const OnboardingFooter: FC = () => {
  return (
    <footer
      data-testid="onboarding-footer"
      className="bg-background-bottom text-text-tertiary h-[var(--onboarding-footer-height)] px-4 pt-6 text-center text-xs leading-5"
    >
      © X-Talent
    </footer>
  );
};
