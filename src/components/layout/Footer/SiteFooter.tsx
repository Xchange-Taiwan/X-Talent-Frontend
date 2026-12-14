'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';

import { usesOnboardingFooter } from '@/lib/routes';

import { OnboardingFooter } from './OnboardingFooter';

/**
 * Chooses the page footer (#1020): the one-line 「© X-Talent」 on the
 * onboarding wizards (see `usesOnboardingFooter`), the site footer
 * (`children`, still rendered on the server by the layout) everywhere else.
 *
 * `useSearchParams` must sit under a Suspense boundary (it would otherwise
 * push the whole layout to client rendering on prerendered pages). The
 * fallback decides by pathname alone, so the prerendered HTML already has the
 * right footer for `/auth/onboarding` and the site footer everywhere else;
 * only first-time mentor creation (decided by the query) can differ, and that
 * page is rendered per request, where the search params are known up front.
 */
export function SiteFooter({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<FooterByPathname>{children}</FooterByPathname>}>
      <FooterByRoute>{children}</FooterByRoute>
    </Suspense>
  );
}

function FooterByRoute({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return usesOnboardingFooter(pathname, searchParams) ? (
    <OnboardingFooter />
  ) : (
    <>{children}</>
  );
}

function FooterByPathname({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return usesOnboardingFooter(pathname, null) ? (
    <OnboardingFooter />
  ) : (
    <>{children}</>
  );
}
