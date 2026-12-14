'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';

import { isOnboardingWizardRoute } from '@/lib/routes';

import { OnboardingFooter } from './OnboardingFooter';

type RouteParams = { get(name: string): string | null };

/**
 * Chooses the page footer (#1020): the one-line 「© X-Talent」 on the
 * onboarding wizards (see `isOnboardingWizardRoute`), the site footer
 * (`children`, still rendered on the server by the layout) everywhere else.
 *
 * `useSearchParams` must sit under a Suspense boundary (it would otherwise
 * push the whole layout to client rendering on prerendered pages). The
 * fallback decides by pathname alone: that is already right for
 * `/auth/onboarding` and every ordinary page. Only first-time mentor creation
 * (`/profile/[pageUserId]/edit?mentor-onboarding=true`) is decided by the
 * query, and it never reaches the fallback in the server HTML: the edit page
 * opts into per-request rendering (`await connection()` in its `page.tsx`;
 * `next build` lists it as 「ƒ Dynamic」), and a per-request render knows the
 * search params, so `useSearchParams` resolves during SSR and the HTML
 * already holds the right footer. If that route were ever prerendered, the
 * fallback would ship the site footer and swap after hydration.
 */
export function SiteFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Suspense
      fallback={<FooterSwitch pathname={pathname}>{children}</FooterSwitch>}
    >
      <FooterWithSearchParams pathname={pathname}>
        {children}
      </FooterWithSearchParams>
    </Suspense>
  );
}

function FooterWithSearchParams({
  pathname,
  children,
}: {
  pathname: string | null;
  children: ReactNode;
}) {
  const searchParams = useSearchParams();
  return (
    <FooterSwitch pathname={pathname} params={searchParams}>
      {children}
    </FooterSwitch>
  );
}

/** The one switch: slim footer on the onboarding wizards, `children` elsewhere. */
function FooterSwitch({
  pathname,
  params = null,
  children,
}: {
  pathname: string | null;
  params?: RouteParams | null;
  children: ReactNode;
}) {
  return isOnboardingWizardRoute(pathname, params) ? (
    <OnboardingFooter />
  ) : (
    <>{children}</>
  );
}
