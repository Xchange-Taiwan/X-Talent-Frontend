'use client';

import dynamic from 'next/dynamic';

import type { ProfileEditExperienceSections } from './ProfileEditMenteeChapters';

/**
 * Client-only, lazily loaded profile sections shared by the profile editor
 * and the first-time mentor wizard (#992), so both use the same loading
 * placeholders and import paths.
 */

const SectionSkeleton = ({ height }: { height: 'h-32' | 'h-40' }) => (
  <div className={`bg-muted ${height} w-full animate-pulse rounded`} />
);

export const LazyJobExperienceSection = dynamic(
  async () => {
    const m = await import('./JobExperienceSection');
    return { default: m.JobExperienceSection };
  },
  { ssr: false, loading: () => <SectionSkeleton height="h-40" /> }
);

export const LazyEducationSection = dynamic(
  async () => {
    const m = await import('./educationSection/educationSection');
    return { default: m.EducationSection };
  },
  { ssr: false, loading: () => <SectionSkeleton height="h-40" /> }
);

export const LazyLinksSection = dynamic(
  async () => {
    const m = await import('./LinkSection');
    return { default: m.LinksSection };
  },
  { ssr: false, loading: () => <SectionSkeleton height="h-32" /> }
);

/** The lazy sections, injected into the profile editor chapters. */
export const PROFILE_EDIT_LAZY_SECTIONS: ProfileEditExperienceSections = {
  JobExperienceSection: LazyJobExperienceSection,
  EducationSection: LazyEducationSection,
  LinksSection: LazyLinksSection,
};
