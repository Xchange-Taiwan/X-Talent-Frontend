import { cn } from '@/lib/utils';

import { ProfileAboutText } from './ProfileAboutText';
import { ProfileSection } from './ProfileSection';

type AboutText = string | null | undefined;
type IndustryHashtag = string | null | undefined;

/**
 * 關於我 shows when there is real about text (not just whitespace) or an
 * industry hashtag. Callers use this to decide the block order and dividers.
 */
export function hasProfileAboutContent(
  about: AboutText,
  industryHashtag: IndustryHashtag
): boolean {
  return Boolean(about?.trim() || industryHashtag);
}

export interface ProfileAboutSectionProps {
  about: AboutText;
  industryHashtag: IndustryHashtag;
  /** e.g. mentor-industry-hashtag / mentee-industry-hashtag. */
  hashtagTestId: string;
  /** Spacing / divider class from createProfileSectionDividers(). */
  className?: string;
}

/**
 * 關於我 block shared by the mentor and mentee profile pages (#1006): the
 * brand-700 industry hashtag sits 12px above the about paragraphs. Renders
 * nothing when the about text is empty or whitespace-only and there is no
 * hashtag, so the page never shows an empty heading.
 */
export function ProfileAboutSection({
  about,
  industryHashtag,
  hashtagTestId,
  className,
}: ProfileAboutSectionProps) {
  if (!hasProfileAboutContent(about, industryHashtag)) return null;

  const hasAboutText = Boolean(about?.trim());

  return (
    <ProfileSection title="關於我" className={className}>
      {industryHashtag && (
        <p
          data-testid={hashtagTestId}
          className={cn(
            // 22px line-height below md (Design Hub, #1011); text-sm's 20px from md.
            'text-brand-700 text-sm leading-[22px] font-medium break-words md:leading-5',
            hasAboutText && 'mb-3'
          )}
        >
          {industryHashtag}
        </p>
      )}
      <ProfileAboutText text={about} />
    </ProfileSection>
  );
}
