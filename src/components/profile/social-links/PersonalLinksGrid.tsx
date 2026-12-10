import { ArrowUpRight } from 'lucide-react';
import React, { useMemo } from 'react';

import {
  SOCIAL_PLATFORM_KEYS,
  type SocialPlatformKey,
} from '@/lib/profile/socialLinks';
import { FOCUS_RING_NO_OFFSET_CLASSES } from '@/lib/ui/focusRing';
import { cn } from '@/lib/utils';

import {
  platformLabelMap,
  type ResolvedDisplaySocialLink,
} from './platformLabelMap';

export interface PersonalLinksGridProps {
  links: ReadonlyArray<ResolvedDisplaySocialLink>;
  isMentor?: boolean;
  location?: string;
}

// Below md (Design Hub mobile, #1011): 13px / 19.5px text, 8px icon gap. From md
// the original 14px / 20px text and 10px gap return. min-h-[44px] keeps the
// tap target at 44px even though the text got tighter.
const LINK_TYPOGRAPHY_CLASSES =
  'text-13 leading-[19.5px] gap-2 md:text-sm md:leading-5 md:gap-2.5';

export function PersonalLinksGrid({
  links,
  isMentor = false,
  location = 'profile_links_section',
}: PersonalLinksGridProps): React.ReactElement {
  const linkByPlatform = useMemo(() => {
    const map = new Map<SocialPlatformKey, ResolvedDisplaySocialLink>();
    for (const item of links) {
      map.set(item.platform, item);
    }
    return map;
  }, [links]);

  return (
    <nav
      aria-label="個人連結"
      // -mx-3 cancels each link's 12px inner padding so the icons line up
      // with the section heading and the columns sit at 0 / 244 / 488 like
      // the Design Hub .xt-social-links (#1006).
      className="-mx-3 grid grid-cols-2 justify-items-start gap-x-5 gap-y-3 sm:grid-cols-3 md:gap-y-4"
    >
      {SOCIAL_PLATFORM_KEYS.map((platform) => {
        const entry = platformLabelMap[platform];
        const activeLink = linkByPlatform.get(platform);
        const displayLabel = entry.shortLabel;

        if (activeLink) {
          return (
            <a
              key={platform}
              href={activeLink.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={entry.label}
              title={entry.label}
              data-analytics-click="profile_social_link"
              data-analytics-event="profile_social_link_click"
              data-analytics-feature="profile"
              data-analytics-location={location}
              data-analytics-omit-destination="true"
              data-analytics-param-platform={platform}
              data-analytics-param-role={isMentor ? 'mentor' : 'mentee'}
              className={cn(
                FOCUS_RING_NO_OFFSET_CLASSES,
                'text-social-link hover:bg-brand-50 inline-flex min-h-[44px] max-w-full items-center rounded-xl px-3 py-2.5 font-normal transition-colors',
                LINK_TYPOGRAPHY_CLASSES
              )}
            >
              <span className="flex size-5 shrink-0 items-center justify-center">
                {entry.icon}
              </span>
              <span className="truncate">{displayLabel}</span>
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
          );
        }

        return (
          <span
            key={platform}
            aria-disabled="true"
            className={cn(
              'text-social-link-unset inline-flex min-h-[44px] max-w-full cursor-default items-center rounded-xl px-3 py-2.5 font-normal',
              LINK_TYPOGRAPHY_CLASSES
            )}
          >
            {/* Unset platforms keep their brand-colour icon; only the label
                is muted (#1006). */}
            <span
              aria-hidden="true"
              className="flex size-5 shrink-0 items-center justify-center"
            >
              {entry.icon}
            </span>
            <span className="truncate">{displayLabel}</span>
          </span>
        );
      })}
    </nav>
  );
}
