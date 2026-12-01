'use client';

import { Briefcase, Compass, MapPin } from 'lucide-react';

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
import {
  splitExperienceDisplay,
  toNonNegativeInt,
} from '@/lib/mentor/mentorStats';
import { cn } from '@/lib/utils';

export interface MenteeSummaryBarProps {
  yearsOfExperience?: string;
  location?: string;
  directionCount?: number;
  className?: string;
}

export function MenteeSummaryBar({
  yearsOfExperience,
  location,
  directionCount = 0,
  className,
}: MenteeSummaryBarProps) {
  const experienceParts = splitExperienceDisplay(yearsOfExperience);
  // 「年」 is set at the same size as the number (Design Hub, #1006).
  const experienceLabel = experienceParts.unit
    ? `${experienceParts.primary} ${experienceParts.unit}`
    : experienceParts.primary;
  const locationLabel = location?.trim() || '—';
  const safeDirectionCount = toNonNegativeInt(directionCount);

  const cells: ProfileSummaryCell[] = [
    {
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
    },
    {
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
    },
    {
      key: 'directions',
      label: '探索方向',
      icon: (
        <Compass
          className={cn('text-text-tertiary', SUMMARY_ICON_CLASS_NAME)}
          aria-hidden="true"
        />
      ),
      content: (
        <div className={SUMMARY_VALUE_ROW_CLASS_NAME}>
          <span className={SUMMARY_VALUE_CLASS_NAME}>{safeDirectionCount}</span>
          <span className={SUMMARY_UNIT_CLASS_NAME}>個職位方向</span>
        </div>
      ),
    },
  ];

  return (
    <ProfileSummaryGrid
      cells={cells}
      ariaLabel="學員摘要資訊"
      testId="mentee-summary-grid"
      className={className}
    />
  );
}
