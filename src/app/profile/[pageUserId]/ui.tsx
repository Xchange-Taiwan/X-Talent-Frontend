'use client';

import { Pencil } from 'lucide-react';
import Image, { type StaticImageData } from 'next/image';
import { useCallback, useMemo } from 'react';

import { MentorBookmarkButton } from '@/components/favorites';
import {
  EducationSection,
  WorkExperienceSection,
} from '@/components/profile/experience-section/ExperienceSection';
import {
  MentorFeedbackSection,
  MentorSummaryBar,
} from '@/components/profile/feedback';
import {
  MenteeProfileContent,
  MenteeSummaryBar,
  MenteeWatchedPositionsCard,
} from '@/components/profile/mentee';
import { ProfileBanner } from '@/components/profile/profile-banner';
import { BookingForm } from '@/components/profile/reservation/BookingForm';
import { ScheduleCalendar } from '@/components/profile/reservation/ScheduleCalendar';
import { PersonalLinksGrid } from '@/components/profile/social-links/PersonalLinksGrid';
import {
  type ResolvedDisplaySocialLink,
  resolveDisplaySocialLinks,
} from '@/components/profile/social-links/platformLabelMap';
import { ProfileAboutText } from '@/components/profile/view/ProfileAboutText';
import { ProfileBadgeSection } from '@/components/profile/view/ProfileBadgeSection';
import {
  createProfileSectionDividers,
  PROFILE_SECTION_HEADING_CLASS_NAME,
} from '@/components/profile/view/profileSectionStyles';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { MentorFeedbackState } from '@/hooks/user/feedback/useMentorFeedback';
import { UserType } from '@/hooks/user/user-data/useUserData';
import { normalizeMentorFromProfile } from '@/lib/mentor/mentorCardModel';
import { BookingCalendarReader } from '@/lib/profile/bookingAvailability';
import {
  deriveProfilePageViewModel,
  resolveMenteeAvatarSrc,
} from '@/lib/profile/profileProjection';
import {
  formatSelectedDate,
  toDateKey,
} from '@/lib/profile/scheduleFormatters';
import { cn } from '@/lib/utils';

import {
  PROFILE_AVATAR_FRAME_CLASS_NAME,
  PROFILE_COLUMNS_CLASS_NAME,
  PROFILE_HEADER_ACTIONS_CLASS_NAME,
  PROFILE_HEADER_GRID_CLASS_NAME,
  PROFILE_IDENTITY_CLASS_NAME,
  PROFILE_MAIN_COLUMN_CLASS_NAME,
  PROFILE_PAGE_CONTAINER_CLASS_NAME,
  PROFILE_SCHEDULE_CARD_CLASS_NAME,
  PROFILE_SIDE_COLUMN_CLASS_NAME,
  PROFILE_TABS_CONTENT_CLASS_NAME,
  PROFILE_TABS_LIST_CLASS_NAME,
  PROFILE_TABS_TRIGGER_CLASS_NAME,
} from './profileLayoutClasses';
import {
  ProfileContentSkeleton,
  ProfileHeaderSkeleton,
  ProfileSummarySkeleton,
  ProfileTabsSkeleton,
  ScheduleSkeleton,
} from './skeleton';

export type ProfileTabKey = 'about' | 'feedback';

interface ProfileIntroSectionsProps {
  userData: UserType;
  industryHashtag?: string | null;
  personalLinks: ReadonlyArray<ResolvedDisplaySocialLink>;
}

function ProfileIntroSections({
  userData,
  industryHashtag,
  personalLinks,
}: ProfileIntroSectionsProps) {
  const hasAboutSection = Boolean(userData.about || industryHashtag);
  const hasPersonalStatement = Boolean(userData.personal_statement);
  const hasBadgeSection = Boolean(
    userData.have_topic?.length || userData.have_skill?.length
  );
  const hasWork = Boolean(userData.workExperiences?.length);
  const hasEducation = Boolean(userData.educations?.length);

  // Dividers only between consecutive rendered blocks (#1009 Q8).
  const nextSpacing = createProfileSectionDividers();
  const aboutClassName = hasAboutSection ? nextSpacing() : undefined;
  // 給導生的話 keeps its own mt-10 spacing (no divider) until PM decides
  // (#1009 Q8); it still counts as a block before the next divider.
  if (hasPersonalStatement) nextSpacing.markRendered();
  const badgeClassName = hasBadgeSection ? nextSpacing() : undefined;
  const workClassName = hasWork ? nextSpacing() : undefined;
  const educationClassName = hasEducation ? nextSpacing() : undefined;
  const linksClassName = nextSpacing();

  return (
    <>
      {hasAboutSection && (
        <div className={aboutClassName}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>關於我</h2>
          {industryHashtag && (
            <p
              data-testid="mentor-industry-hashtag"
              className={cn(
                'text-brand-700 text-sm font-medium break-words',
                userData.about && 'mb-3'
              )}
            >
              {industryHashtag}
            </p>
          )}
          <ProfileAboutText text={userData.about} />
        </div>
      )}

      {/* 給導生的話 is not in the Design Hub yet; kept as-is pending Bonny (#1006). */}
      {hasPersonalStatement && (
        <div className={hasAboutSection ? 'mt-10' : undefined}>
          <p className="mb-4 text-xl font-bold">給導生的話</p>
          <p className="text-text-tertiary text-sm break-words whitespace-pre-line">
            {userData.personal_statement}
          </p>
        </div>
      )}

      {hasBadgeSection && (
        <div className={badgeClassName}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>服務與專長</h2>
          <div className="flex flex-col gap-6">
            <ProfileBadgeSection
              title="我能提供的服務"
              items={userData.have_topic}
              tone="brand"
              subheading
            />
            <ProfileBadgeSection
              title="專業能力"
              items={userData.have_skill}
              tone="subtle"
              subheading
            />
          </div>
        </div>
      )}

      {hasWork && (
        <div className={workClassName}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>工作經驗</h2>
          <WorkExperienceSection
            workExperiences={userData.workExperiences}
            industries={userData.industries}
          />
        </div>
      )}

      {hasEducation && (
        <div className={educationClassName}>
          <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>教育經歷</h2>
          <EducationSection educations={userData.educations} />
        </div>
      )}

      <div className={linksClassName}>
        <h2 className={PROFILE_SECTION_HEADING_CLASS_NAME}>個人連結</h2>
        <PersonalLinksGrid
          links={personalLinks}
          isMentor={Boolean(userData.is_mentor)}
          location="profile_links_section"
        />
      </div>
    </>
  );
}

interface Props {
  userData: UserType | null;
  userLoading: boolean;
  schedule: BookingCalendarReader;
  scheduleLoaded: boolean;
  feedback?: Partial<MentorFeedbackState>;
  defaultTab?: ProfileTabKey;
  loginUserId: string;
  isIdentityResolved: boolean;
  canShowOwnerControls: boolean;
  avatarSrc: string | StaticImageData;
  onReservation: () => void;
  onEditProfile: () => void;
  editorDialog?: React.ReactNode;
  showBookmark?: boolean;
  feedbackEnabled?: boolean;
}

export default function ProfilePageUI({
  userData,
  userLoading,
  schedule,
  scheduleLoaded,
  feedback,
  defaultTab = 'about',
  loginUserId,
  isIdentityResolved,
  canShowOwnerControls,
  avatarSrc,
  onReservation,
  onEditProfile,
  editorDialog,
  showBookmark,
  feedbackEnabled: feedbackEnabledProp,
}: Props) {
  const { selectedDate, setSelectedDate, getDayBookingStatus } = schedule;

  const locationLabel = userData?.location || undefined;

  const safePersonalLinks = useMemo(
    () => resolveDisplaySocialLinks(userData?.personalLinks),
    [userData?.personalLinks]
  );

  const viewModel = useMemo(
    () =>
      deriveProfilePageViewModel({
        userData,
        userLoading,
        isIdentityResolved,
        canShowOwnerControls,
        feedback,
        favoritesEnabled: showBookmark,
        feedbackEnabled: feedbackEnabledProp,
        safePersonalLinksCount: safePersonalLinks.length,
        resolvedLocation: locationLabel,
      }),
    [
      userData,
      userLoading,
      isIdentityResolved,
      canShowOwnerControls,
      feedback,
      showBookmark,
      feedbackEnabledProp,
      safePersonalLinks.length,
      locationLabel,
    ]
  );

  const {
    showScheduleRegion,
    isOwnMentorProfile,
    canShowMentorOwnerControls,
    canShowMenteeOwnerControls,
    canShowMentorBookmark,
    feedbackEnabled,
    effectiveRatingCount,
    effectiveRatingAverage,
    effectiveCompletedMeetings,
    mentorIndustryHashtag,
    menteeIndustryHashtag,
    menteeEmpty,
    menteePositions,
    menteeLatestRole,
    menteeExperienceDisplay,
  } = viewModel;

  // Only mentors viewing their own profile see booking status dots.
  const getDateStatus = useCallback(
    (date: Date) =>
      isOwnMentorProfile ? getDayBookingStatus(toDateKey(date)) : null,
    [isOwnMentorProfile, getDayBookingStatus]
  );

  const mentorSnapshot = useMemo(
    () =>
      userData?.is_mentor ? normalizeMentorFromProfile(userData) : undefined,
    [userData]
  );

  const effectiveAvatarSrc =
    userData && !userData.is_mentor
      ? resolveMenteeAvatarSrc(userData.avatar)
      : avatarSrc;

  // canShowOwnerControls gates owner actions: until useSession() settles,
  // withhold buttons rather than flash a guest view before correcting.
  const canShowEditButton =
    canShowMentorOwnerControls || canShowMenteeOwnerControls;
  const hasHeaderActions = canShowMentorBookmark || canShowEditButton;

  // Tabs only render on mentor pages with feedback enabled. While loading the
  // role is usually unknown, so assume a mentor unless the data already says
  // mentee; this keeps the content from jumping once the page loads.
  const showTabsSkeleton = feedbackEnabled && userData?.is_mentor !== false;

  return (
    <div>
      <ProfileBanner />

      <div
        data-testid="profile-page-container"
        className={PROFILE_PAGE_CONTAINER_CLASS_NAME}
      >
        {userLoading ? (
          <>
            <ProfileHeaderSkeleton />
            <ProfileSummarySkeleton />
          </>
        ) : userData ? (
          <>
            <div className={PROFILE_HEADER_GRID_CLASS_NAME}>
              <div className={PROFILE_AVATAR_FRAME_CLASS_NAME}>
                <Image
                  src={effectiveAvatarSrc}
                  alt={'Avatar of ' + userData.name}
                  fill
                  sizes="112px"
                  className="object-cover"
                  unoptimized={
                    typeof effectiveAvatarSrc === 'string' &&
                    effectiveAvatarSrc.startsWith('/avatars/')
                  }
                  priority
                />
              </div>

              <div className={PROFILE_IDENTITY_CLASS_NAME}>
                <h1 className="text-text-primary lg:text-28 text-2xl leading-8 font-bold break-words lg:leading-9">
                  {userData.name}
                </h1>
                {userData.is_mentor ? (
                  (userData.job_title || userData.company) && (
                    <p className="text-text-secondary mt-1 text-sm leading-[22px]">
                      {userData.job_title}
                      {userData.job_title && userData.company && (
                        <span className="text-text-tertiary"> · </span>
                      )}
                      {userData.company}
                    </p>
                  )
                ) : menteeLatestRole ? (
                  <p className="text-text-secondary mt-1 text-sm leading-[22px]">
                    {menteeLatestRole.jobTitle}
                    {menteeLatestRole.jobTitle && menteeLatestRole.company && (
                      <span className="text-text-tertiary"> at </span>
                    )}
                    {menteeLatestRole.company}
                  </p>
                ) : null}
              </div>

              {hasHeaderActions && (
                <div
                  data-testid="profile-header-actions"
                  className={PROFILE_HEADER_ACTIONS_CLASS_NAME}
                >
                  {canShowMentorBookmark && (
                    <MentorBookmarkButton
                      mentorId={userData.user_id}
                      mentorName={userData.name}
                      mentorSnapshot={mentorSnapshot}
                      feature="profile"
                      variant="outline"
                      tooltipSide="top"
                      tooltipAlign="end"
                    />
                  )}
                  {canShowEditButton && (
                    <Button
                      variant="outline"
                      shape="pill"
                      className="text-text-secondary h-11 gap-2 rounded-full px-3.5 focus-visible:ring-offset-0"
                      onClick={onEditProfile}
                      data-analytics-click="profile_edit_click"
                      data-analytics-feature="profile"
                      data-analytics-location="profile_header"
                    >
                      <Pencil className="size-[18px]" aria-hidden="true" />
                      編輯個人資訊
                    </Button>
                  )}
                </div>
              )}
            </div>

            {userData.is_mentor ? (
              <MentorSummaryBar
                ratingAverage={effectiveRatingAverage}
                ratingCount={effectiveRatingCount}
                completedMeetingCount={effectiveCompletedMeetings}
                yearsOfExperience={userData.years_of_experience}
                location={locationLabel}
                includeRating={feedbackEnabled}
              />
            ) : !menteeEmpty ? (
              <MenteeSummaryBar
                yearsOfExperience={menteeExperienceDisplay}
                location={locationLabel}
                directionCount={menteePositions.length}
              />
            ) : null}
          </>
        ) : null}

        <div
          data-testid="profile-columns"
          className={PROFILE_COLUMNS_CLASS_NAME}
        >
          <div className={PROFILE_MAIN_COLUMN_CLASS_NAME}>
            {userLoading ? (
              <>
                {showTabsSkeleton && <ProfileTabsSkeleton />}
                <ProfileContentSkeleton withTabs={showTabsSkeleton} />
              </>
            ) : userData ? (
              userData.is_mentor ? (
                (() => {
                  const mentorIntroSections = (
                    <ProfileIntroSections
                      userData={userData}
                      industryHashtag={mentorIndustryHashtag}
                      personalLinks={safePersonalLinks}
                    />
                  );

                  if (!feedbackEnabled) {
                    return mentorIntroSections;
                  }

                  return (
                    <Tabs defaultValue={defaultTab}>
                      <TabsList
                        aria-label="導師頁面分頁"
                        className={PROFILE_TABS_LIST_CLASS_NAME}
                      >
                        <TabsTrigger
                          value="about"
                          data-analytics-click="profile_tab_about"
                          data-analytics-event="profile_tab_click"
                          data-analytics-feature="profile"
                          data-analytics-location="profile_tabs"
                          data-analytics-param-tab-name="about"
                          data-analytics-param-mentor-id={String(
                            userData.user_id
                          )}
                          className={PROFILE_TABS_TRIGGER_CLASS_NAME}
                        >
                          簡介
                        </TabsTrigger>
                        <TabsTrigger
                          value="feedback"
                          data-analytics-click="profile_tab_feedback"
                          data-analytics-event="profile_tab_click"
                          data-analytics-feature="profile"
                          data-analytics-location="profile_tabs"
                          data-analytics-param-tab-name="feedback"
                          data-analytics-param-mentor-id={String(
                            userData.user_id
                          )}
                          className={cn(
                            PROFILE_TABS_TRIGGER_CLASS_NAME,
                            'group gap-2'
                          )}
                        >
                          <span>評價</span>
                          <span className="text-text-tertiary group-data-[state=active]:text-brand-700 text-xs leading-4 font-normal tabular-nums">
                            {effectiveRatingCount}
                          </span>
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent
                        value="about"
                        className={PROFILE_TABS_CONTENT_CLASS_NAME}
                      >
                        {mentorIntroSections}
                      </TabsContent>

                      <TabsContent
                        value="feedback"
                        className={PROFILE_TABS_CONTENT_CLASS_NAME}
                      >
                        <MentorFeedbackSection
                          items={feedback?.items ?? []}
                          totalRatingCount={effectiveRatingCount}
                          ratingAverage={effectiveRatingAverage}
                          page={feedback?.page}
                          pageSize={feedback?.pageSize}
                          isLoading={Boolean(feedback?.isLoading)}
                          error={feedback?.error ?? null}
                          onPageChange={feedback?.setPage}
                          onRetry={feedback?.reload}
                        />
                      </TabsContent>
                    </Tabs>
                  );
                })()
              ) : (
                <MenteeProfileContent
                  userData={userData}
                  isEmpty={menteeEmpty}
                  industryHashtag={menteeIndustryHashtag}
                  personalLinks={safePersonalLinks}
                />
              )
            ) : null}
          </div>

          {showScheduleRegion ? (
            <div
              data-testid="profile-side-column"
              className={PROFILE_SIDE_COLUMN_CLASS_NAME}
            >
              {!scheduleLoaded ? (
                <ScheduleSkeleton />
              ) : (
                <div className="flex w-full flex-col gap-4">
                  <div className={PROFILE_SCHEDULE_CARD_CLASS_NAME}>
                    <div className="border-background-border mb-3 border-b pb-3">
                      <p className="text-text-tertiary mb-1 text-xs font-medium">
                        可預約日期
                      </p>
                      <h2 className="text-text-primary text-2xl font-semibold tracking-tight md:text-3xl xl:text-2xl">
                        {formatSelectedDate(
                          selectedDate
                            ? new Date(selectedDate + 'T00:00:00')
                            : undefined
                        )}
                      </h2>
                    </div>

                    <ScheduleCalendar
                      size="profile"
                      selected={
                        selectedDate
                          ? new Date(selectedDate + 'T00:00:00')
                          : new Date()
                      }
                      month={
                        schedule.year && schedule.month
                          ? new Date(schedule.year, schedule.month - 1, 1)
                          : undefined
                      }
                      onSelect={(d) => setSelectedDate(d ? toDateKey(d) : null)}
                      onMonthChange={(d) => schedule.onMonthChange?.(d)}
                      allowedDates={schedule.allowedDates}
                      showTodayStyle={false}
                      disableEmptyDates={true}
                      isMonthLoading={!schedule.slotsSnapshot.monthLoaded}
                      getDateStatus={getDateStatus}
                      hasError={schedule.hasError}
                      onRetry={schedule.reload}
                    />
                  </div>
                  {!schedule.hasError && (
                    <BookingForm
                      isOwnMentorProfile={isOwnMentorProfile}
                      isUserDataLoading={userLoading || !isIdentityResolved}
                      isAuthenticated={!!loginUserId}
                      isIdentityResolved={isIdentityResolved}
                      mentorId={userData?.user_id}
                      reader={schedule}
                      onReservation={onReservation}
                      myUserId={loginUserId}
                    />
                  )}
                  {editorDialog}
                </div>
              )}
            </div>
          ) : !userLoading && userData && !userData.is_mentor ? (
            <div
              data-testid="profile-side-column"
              className={PROFILE_SIDE_COLUMN_CLASS_NAME}
            >
              <MenteeWatchedPositionsCard positions={menteePositions} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
