import { connection } from 'next/server';

import { fetchTagCatalogServer } from '@/services/profile/tagCatalog.server';

import EditProfileContainer from './container';

export default async function Page({
  params,
}: {
  params: Promise<{ pageUserId: string }>;
}) {
  // Render per request, never prerender. The root layout's SiteFooter picks
  // the one-line onboarding footer from `?mentor-onboarding=true`; a prerendered
  // page does not know the query, so its HTML would hold the 290px site footer
  // until hydration swaps it (#1020). A per-request render knows the search
  // params, so the server HTML already has the right footer.
  await connection();
  const { pageUserId } = await params;
  const initialTagCatalog = await fetchTagCatalogServer('zh_TW');

  return (
    <EditProfileContainer
      pageUserId={pageUserId}
      initialTagCatalog={initialTagCatalog}
    />
  );
}
