import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PersonJsonLd } from '@/components/seo/PersonJsonLd';
import { buildTagLabelMap } from '@/lib/profile/tagLabelMap';
import { normalizePositiveUserId } from '@/lib/profile/userId';
import { buildMentorMetadata } from '@/lib/seo/buildMentorMetadata';
import { sanitizePublicProfile } from '@/lib/seo/sanitizePublicProfile';
import { getSiteUrl } from '@/lib/site-url';
import { fetchTagCatalogServer } from '@/services/profile/tagCatalog.server';
import { fetchUserByIdServer } from '@/services/profile/user.server';
import type { MentorProfileVO } from '@/types/user';

import ProfilePageContainer from './container';

// ISR: each (userId) profile page is cached on the server for 600s. Edit
// submit calls revalidatePath to invalidate on demand.
export const revalidate = 600;

interface PageProps {
  params: Promise<{ pageUserId: string }>;
}

const FALLBACK_METADATA: Metadata = {
  title: 'XChange Talent Pool',
  robots: { index: false, follow: false },
};

type ProfileRead =
  | { available: true; dto: MentorProfileVO | null }
  | { available: false; dto: null };

/** `available: false` = the backend failed, not that the user is missing. */
async function readProfile(userId: string): Promise<ProfileRead> {
  try {
    return { available: true, dto: await fetchUserByIdServer(userId, 'zh_TW') };
  } catch {
    // Already logged by fetchUserByIdServer.
    return { available: false, dto: null };
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { pageUserId } = await params;
  const canonicalUserId = normalizePositiveUserId(pageUserId);
  if (!canonicalUserId) return FALLBACK_METADATA;
  const [{ available, dto }, catalogs] = await Promise.all([
    readProfile(canonicalUserId),
    fetchTagCatalogServer('zh_TW'),
  ]);
  // Do not tell search engines to drop a profile over a backend hiccup.
  if (!available) return { title: FALLBACK_METADATA.title };
  if (!dto) return FALLBACK_METADATA;
  return buildMentorMetadata(
    sanitizePublicProfile(dto, buildTagLabelMap(catalogs))
  );
}

export default async function Page({ params }: PageProps) {
  const { pageUserId } = await params;
  const canonicalUserId = normalizePositiveUserId(pageUserId);
  if (!canonicalUserId) notFound();

  const [{ available, dto: initialDto }, catalogs] = await Promise.all([
    readProfile(canonicalUserId),
    fetchTagCatalogServer('zh_TW'),
  ]);

  const hasServerApiUrl = Boolean(
    process.env.SSR_API_URL || process.env.NEXT_PUBLIC_API_URL
  );
  // When the backend failed, the browser loads the profile itself and shows
  // its own retry button if that fails too (#1068).
  if (available && !initialDto && hasServerApiUrl) notFound();

  // Login state is resolved entirely client-side (see ProfilePageContainer's
  // useIdentity()). Dropping the SSR getServerSession() call here lets this
  // route stay ISR-cacheable (`revalidate = 60` below) instead of being
  // forced into per-request dynamic rendering just to read the auth cookie -
  // the cost was every navigation re-fetching from the backend with no
  // caching. useIdentity's session-hint-cookie fast path (see
  // container.tsx) resolves identity before role-specific UI ever renders,
  // so there is no first-paint flash to trade off here.
  const publicProfile = initialDto
    ? sanitizePublicProfile(initialDto, buildTagLabelMap(catalogs))
    : null;
  const siteUrl = getSiteUrl();

  return (
    <>
      {publicProfile && (
        <PersonJsonLd profile={publicProfile} siteUrl={siteUrl} />
      )}
      <ProfilePageContainer
        pageUserId={pageUserId}
        initialDto={initialDto}
        initialCatalogs={catalogs}
      />
    </>
  );
}
