'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { syncGaPageContext } from '@/lib/analytics';

/**
 * Keeps the safe GA page context (`gtag('set')` page_location / page_referrer)
 * in step with every SPA URL change, including query-only changes and
 * back/forward. Deliberately separate from `PageViewTracker`, whose page_view
 * waits for the session and de-duplicates by pathname (X-Tracker #1047).
 *
 * Uses `useSearchParams`, so render it inside a `<Suspense>` boundary to keep
 * statically rendered routes static.
 */
export default function GaPageContextSync(): null {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? '';

  useEffect(() => {
    syncGaPageContext();
  }, [pathname, search]);

  return null;
}
