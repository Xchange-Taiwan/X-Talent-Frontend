'use client';

import { Briefcase, MapPin, Star, Users } from 'lucide-react';

import {
  type ProfileSummaryCell,
  ProfileSummaryGrid,
} from '@/components/profile/summary-bar/ProfileSummaryGrid';
import {
  SUMMARY_ICON_CLASS_NAME,
  SUMMARY_UNIT_CLASS_NAME,
  SUMMARY_VALUE_CLASS_NAME,
  SUMMARY_VALUE_ROW_CLASS_NAME,
} from '@/components/profile/summary-bar/profileSummaryLayout';
import { isFeedbackEnabled } from '@/lib/featureFlags';
import {
  formatRatingScoreValue,
  splitExperienceDisplay,
  toNonNegativeInt,
} from '@/lib/mentor/mentorStats';
import { cn } from '@/lib/utils';

export interface MentorSummaryBarProps {
  ratingAverage?: number | null;
  ratingCount?: number | null;
  completedMeetingCount?: number | null;
  yearsOfExperience?: string;
  location?: string;
  includeRating?: boolean;
  className?: string;
}

export function MentorSummaryBar({
  ratingAverage = null,
  ratingCount = 0,
  completedMeetingCount = 0,
  yearsOfExperience,
  location,
  includeRating,
  className,
}: MentorSummaryBarProps) {
  const feedbackEnabled = includeRating ?? isFeedbackEnabled();
  const safeRatingCount = feedbackEnabled ? toNonNegativeInt(ratingCount) : 0;
  const formattedScore =
    safeRatingCount > 0 ? formatRatingScoreValue(ratingAverage) : null;
  const hasRating = formattedScore !== null;
  const safeCompletedCount = toNonNegativeInt(completedMeetingCount);
  const hasCompletedMeetings = safeCompletedCount > 0;
  const experienceParts = splitExperienceDisplay(yearsOfExperience);
  // 「年」 is set at the same size as the number (Design Hub, #1006).
  const experienceLabel = experienceParts.unit
    ? `${experienceParts.primary} ${experienceParts.unit}`
    : experienceParts.primary;
  const locationLabel = location?.trim() || '—';

  const cells: ProfileSummaryCell[] = [];

  if (hasRating) {
    cells.push({
      key: 'rating',
      label: '評分',
      icon: (
        <Star
          className={cn(
            'fill-brand-700 text-brand-700',
            SUMMARY_ICON_CLASS_NAME
          )}
          aria-hidden="true"
        />
      ),
      content: (
        <div className={SUMMARY_VALUE_ROW_CLASS_NAME}>
          <span className={SUMMARY_VALUE_CLASS_NAME}>{formattedScore}</span>
          <span className={SUMMARY_UNIT_CLASS_NAME}>/ 10</span>
        </div>
      ),
    });
  }

  if (hasCompletedMeetings) {
    cells.push({
      key: 'meetings',
      label: '已完成 1-on-1',
      icon: (
        <Users
          className={cn('text-text-tertiary', SUMMARY_ICON_CLASS_NAME)}
          aria-hidden="true"
        />
      ),
      content: (
        <div className={SUMMARY_VALUE_ROW_CLASS_NAME}>
          <span className={SUMMARY_VALUE_CLASS_NAME}>{safeCompletedCount}</span>
          <span className={SUMMARY_UNIT_CLASS_NAME}>場</span>
        </div>
      ),
    });
  }

  cells.push({
    key: 'experience',
    label: '經驗',
    icon: (
      <Briefcase
        className={cn('text-text-tertiary', SUMMARY_ICON_CLASS_NAME)}
        aria-hidden="true"
      />
    ),
    content: (
      <div className={SUMMARY_VALUE_ROW_CLASS_NAME}>
        <span className={SUMMARY_VALUE_CLASS_NAME}>{experienceLabel}</span>
      </div>
    ),
  });

  cells.push({
    key: 'location',
    label: '地點',
    icon: (
      <MapPin
        className={cn('text-text-tertiary', SUMMARY_ICON_CLASS_NAME)}
        aria-hidden="true"
      />
    ),
    content: (
      <div className={SUMMARY_VALUE_ROW_CLASS_NAME}>
        <span className={cn(SUMMARY_VALUE_CLASS_NAME, 'font-normal')}>
          {locationLabel}
        </span>
      </div>
    ),
  });

  return (
    <ProfileSummaryGrid
      cells={cells}
      ariaLabel="導師摘要資訊"
      testId="mentor-summary-grid"
      className={className}
    />
  );
}
