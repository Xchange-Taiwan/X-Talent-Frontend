import { type ReactNode, useEffect } from 'react';

import { Footer } from '@/components/layout/Footer';

/**
 * Storybook-only stand-in for the real page around an onboarding wizard
 * (#1020): the root layout's fixed header (`--header-height`, + the
 * announcement banner when `banner` is set), a `main` offset by both, and the
 * site footer (#1067). The card area plus the top of the footer fill the first
 * screen, so the stories measure the card the way it sits on the real page.
 */
export function OnboardingStoryWrapper({
  children,
  banner = false,
}: {
  children: ReactNode;
  banner?: boolean;
}) {
  useEffect(() => {
    if (!banner) return undefined;
    document.documentElement.style.setProperty('--banner-height', '44px');
    return () => {
      document.documentElement.style.removeProperty('--banner-height');
    };
  }, [banner]);

  return (
    <div className="bg-background-onboarding flex min-h-dvh flex-col">
      {banner && (
        <div className="bg-brand-700 text-text-white fixed inset-x-0 top-0 z-50 flex h-11 items-center justify-center text-sm">
          公告橫幅（--banner-height）
        </div>
      )}
      <div className="bg-light border-background-border fixed inset-x-0 top-[var(--banner-height,0px)] z-40 flex h-[var(--header-height)] items-center border-b px-5 text-sm">
        固定導覽列（--header-height）
      </div>
      <main className="grow pt-[calc(var(--header-height)_+_var(--banner-height,0px))]">
        {children}
      </main>
      <Footer />
    </div>
  );
}
