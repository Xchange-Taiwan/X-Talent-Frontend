import type { ReactNode } from 'react';

import { PROFILE_SECTION_HEADING_CLASS_NAME } from './profileSectionStyles';

export interface ProfileSectionProps {
  /** Section h2 text, e.g. 工作經驗. */
  title: string;
  /** Spacing / divider class from createProfileSectionDividers(). */
  className?: string;
  children: ReactNode;
}

/**
 * One block of the mentor / mentee profile page (Design Hub
 * `.xt-profile-block`, #1006): a <section> with the shared h2 heading.
 * The caller decides the divider via createProfileSectionDividers() so lines
 * only sit between rendered blocks.
 */
export function ProfileSection({
  title,
  className,
  children,
}: ProfileSectionProps) {
  return (
    <section className={className}>
      <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>{title}</h2>
      {children}
    </section>
  );
}
