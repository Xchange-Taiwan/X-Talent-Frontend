import { ProfileBanner } from '@/components/profile/profile-banner';
import {
  getSummaryCellClassName,
  getSummaryGridClassName,
} from '@/components/profile/summary-bar/profileSummaryLayout';
import { Skeleton } from '@/components/ui/skeleton';
import { isFeedbackEnabled } from '@/lib/featureFlags';
import { cn } from '@/lib/utils';

import {
  PROFILE_AVATAR_FRAME_CLASS_NAME,
  PROFILE_COLUMNS_CLASS_NAME,
  PROFILE_HEADER_GRID_CLASS_NAME,
  PROFILE_IDENTITY_CLASS_NAME,
  PROFILE_MAIN_COLUMN_CLASS_NAME,
  PROFILE_PAGE_CONTAINER_CLASS_NAME,
  PROFILE_SCHEDULE_CARD_CLASS_NAME,
  PROFILE_SIDE_COLUMN_CLASS_NAME,
  PROFILE_TABS_CONTENT_CLASS_NAME,
  PROFILE_TABS_SKELETON_CLASS_NAME,
  PROFILE_TABS_SKELETON_ITEM_CLASS_NAME,
} from './profileLayoutClasses';

export function ProfileHeaderSkeleton() {
  return (
    <div className={PROFILE_HEADER_GRID_CLASS_NAME}>
      <Skeleton
        className={cn(PROFILE_AVATAR_FRAME_CLASS_NAME, 'bg-background-bottom')}
      />
      {/* Same box as the loaded name (32/36px) + 4px + job title (22px). */}
      <div className={cn(PROFILE_IDENTITY_CLASS_NAME, 'flex flex-col gap-1')}>
        <Skeleton className="h-8 w-48 lg:h-9" />
        <Skeleton className="h-[22px] w-32" />
      </div>
    </div>
  );
}

const SUMMARY_SKELETON_CELLS = 4;

/** Placeholder for the summary bar so the page does not jump once it loads. */
export function ProfileSummarySkeleton() {
  return (
    <div
      data-testid="profile-summary-skeleton"
      aria-hidden="true"
      className={getSummaryGridClassName(SUMMARY_SKELETON_CELLS)}
    >
      {Array.from({ length: SUMMARY_SKELETON_CELLS }).map((_, i) => (
        <div
          key={i}
          className={getSummaryCellClassName(i, SUMMARY_SKELETON_CELLS)}
        >
          <Skeleton className="h-5 w-16" />
          <Skeleton className="mt-2 h-7 w-20 md:h-[30px]" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for the mentor 簡介 / 評價 tabs (48px row). */
export function ProfileTabsSkeleton() {
  return (
    <div
      data-testid="profile-tabs-skeleton"
      aria-hidden="true"
      className={PROFILE_TABS_SKELETON_CLASS_NAME}
    >
      <div className={PROFILE_TABS_SKELETON_ITEM_CLASS_NAME}>
        <Skeleton className="h-4 w-8" />
      </div>
      <div className={PROFILE_TABS_SKELETON_ITEM_CLASS_NAME}>
        <Skeleton className="h-4 w-12" />
      </div>
    </div>
  );
}

interface ProfileContentSkeletonProps {
  /** Adds the tabs-to-content gap; only when the tabs placeholder is shown. */
  withTabs?: boolean;
}

export function ProfileContentSkeleton({
  withTabs = false,
}: ProfileContentSkeletonProps) {
  return (
    <div
      data-testid="profile-content-skeleton"
      className={cn(
        withTabs && PROFILE_TABS_CONTENT_CLASS_NAME,
        'flex w-full flex-col gap-8'
      )}
    >
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-16" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-24" />
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-20 rounded-full" />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-20" />
        <div className="flex flex-col gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Same card shell as the loaded booking calendar so the side column keeps its size. */
export function ScheduleSkeleton() {
  return (
    <div className="flex w-full flex-col gap-4">
      <div
        className={cn(PROFILE_SCHEDULE_CARD_CLASS_NAME, 'flex flex-col gap-4')}
      >
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-10 w-full rounded-full" />
    </div>
  );
}

interface ProfilePageSkeletonProps {
  /**
   * Whether the loaded page will show the 簡介 / 評價 tabs. The role is not
   * known before the profile loads, so this defaults to the feedback flag
   * (mentor pages only show tabs when feedback is enabled). A mentee page
   * with feedback on still shows the placeholder briefly; the summary bar
   * placeholder stays for the same reason (#1006 review).
   */
  withTabs?: boolean;
}

export function ProfilePageSkeleton({
  withTabs = isFeedbackEnabled(),
}: ProfilePageSkeletonProps = {}) {
  // animate-delayed-fade-in stays invisible for the first ~150ms - a fast
  // navigation (page ready before then) never flashes this skeleton at
  // all, only a genuinely slow one fades it in. Used as both the route
  // `loading.tsx` fallback and container.tsx's dynamic-import fallback.
  return (
    <div className="animate-delayed-fade-in">
      <ProfileBanner />

      <div
        data-testid="profile-page-container"
        className={PROFILE_PAGE_CONTAINER_CLASS_NAME}
      >
        <ProfileHeaderSkeleton />
        <ProfileSummarySkeleton />

        <div
          data-testid="profile-columns"
          className={PROFILE_COLUMNS_CLASS_NAME}
        >
          <div className={PROFILE_MAIN_COLUMN_CLASS_NAME}>
            {withTabs && <ProfileTabsSkeleton />}
            <ProfileContentSkeleton withTabs={withTabs} />
          </div>
          <div
            data-testid="profile-side-column"
            className={PROFILE_SIDE_COLUMN_CLASS_NAME}
          >
            <ScheduleSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}
