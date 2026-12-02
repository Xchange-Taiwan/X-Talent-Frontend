'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

import { CategoryMultiSelectField } from '@/components/profile/edit/CategoryMultiSelectField';
import {
  CHAPTER_SCROLL_MARGIN,
  EDIT_PROFILE_FORM_ID,
} from '@/components/profile/edit/editorLayout';
import {
  LazyEducationSection,
  LazyJobExperienceSection,
  LazyLinksSection,
} from '@/components/profile/edit/lazySections';
import { MenteePreferenceSection } from '@/components/profile/edit/MenteePreferenceSection';
import {
  ProfileEditAboutSection,
  ProfileEditBasicInfo,
} from '@/components/profile/edit/ProfileEditBasicInfo';
import { ProfileEditLayout } from '@/components/profile/edit/ProfileEditLayout';
import { Section } from '@/components/profile/edit/Section';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { PageLoading } from '@/components/ui/loading-spinner';
import { useProfileAuth } from '@/hooks/user/auth/useProfileAuth';
import useLocations from '@/hooks/user/country/useLocations';
import { useProfileEditorSession } from '@/hooks/user/profile/useProfileEditorSession';
import useTagCatalog from '@/hooks/user/tags/useTagCatalog';
import { isDualTrackV2Enabled } from '@/lib/featureFlags';
import { tagGroupsToCategories } from '@/lib/profile/categoryGrouping';
import { MENTOR_ONBOARDING_KEY } from '@/lib/routes';
import type { TagCatalogsByBucket } from '@/types/tagCatalog';

// Only first-time mentor creation (?mentor-onboarding=true) uses the wizard,
// so keep it out of the edit page chunk that every profile edit loads.
const MentorOnboardingWizard = dynamic(
  async () => {
    const m =
      await import('@/components/profile/mentor-onboarding/MentorOnboardingWizard');
    return { default: m.MentorOnboardingWizard };
  },
  { ssr: false, loading: () => <PageLoading /> }
);

interface Props {
  pageUserId: string;
  initialTagCatalog: TagCatalogsByBucket;
}

export default function EditProfileContainer({
  pageUserId,
  initialTagCatalog,
}: Props) {
  const searchParams = useSearchParams();
  const isMentorOnboarding =
    searchParams?.get(MENTOR_ONBOARDING_KEY) === 'true' ||
    searchParams?.get('onboarding') === 'true';

  const { isAuthorized, isResolving } = useProfileAuth(pageUserId);

  const { locations } = useLocations('zh_TW');
  const locationOptions = useMemo(
    () => locations.map((loc) => ({ value: loc.value, label: loc.text })),
    [locations]
  );
  const tagCatalog = useTagCatalog('zh_TW', initialTagCatalog);
  const industries = tagCatalog.industry;

  const {
    form,
    formRef,
    userDto,
    isMentorRole,
    isError,
    isHydrating,
    isSaving,
    handleAvatarFileChange,
    handleSelectPresetAvatar,
    handleFormSubmit,
    handleGoToPrev,
    isPromptOpen,
    cancelLeave,
    confirmLeave,
  } = useProfileEditorSession({
    pageUserId,
    isAuthorized,
    isMentorOnboarding,
    industryCatalog: industries,
  });

  const haveTopicCategories = useMemo(
    () => tagGroupsToCategories(tagCatalog.have_topic),
    [tagCatalog.have_topic]
  );
  const haveSkillCategories = useMemo(
    () => tagGroupsToCategories(tagCatalog.have_skill),
    [tagCatalog.have_skill]
  );
  const wantPositionCategories = useMemo(
    () => tagGroupsToCategories(tagCatalog.want_position),
    [tagCatalog.want_position]
  );
  const wantSkillCategories = useMemo(
    () => tagGroupsToCategories(tagCatalog.want_skill),
    [tagCatalog.want_skill]
  );
  const wantTopicCategories = useMemo(
    () => tagGroupsToCategories(tagCatalog.want_topic),
    [tagCatalog.want_topic]
  );

  if (isResolving) return <PageLoading />;

  if (!isAuthorized) return null;

  if (isError) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center space-y-4">
        <p className="text-status-error-default text-lg font-medium">
          載入失敗，請稍後再試。
        </p>
        <Button onClick={() => window.location.reload()} variant="outline">
          重新整理
        </Button>
      </div>
    );
  }

  if (isHydrating) return <PageLoading />;

  const unsavedChangesDialog = (
    <Dialog
      open={isPromptOpen}
      onOpenChange={(open) => {
        if (!open) cancelLeave();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>尚未儲存的變更</DialogTitle>
          <DialogDescription>尚未儲存的變更將不會保留。</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-end">
          <Button variant="outline" onClick={cancelLeave}>
            繼續編輯
          </Button>
          <Button variant="destructive" onClick={confirmLeave}>
            離開頁面
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // First-time mentor creation is a multi-step wizard (#992); existing
  // mentors and mentees keep the single-page editor below. Both use the same
  // form instance and save handler from useProfileEditorSession.
  if (isMentorOnboarding) {
    return (
      <div className="bg-background-bottom min-h-[calc(100vh-70px)] pb-16">
        <MentorOnboardingWizard
          form={form}
          formRef={formRef}
          userName={userDto?.name ?? undefined}
          locationOptions={locationOptions}
          locations={locations}
          industries={industries}
          haveTopicCategories={haveTopicCategories}
          haveSkillCategories={haveSkillCategories}
          isSaving={isSaving}
          onAvatarFileChange={handleAvatarFileChange}
          onSubmit={handleFormSubmit}
          onExit={handleGoToPrev}
        />
        {unsavedChangesDialog}
      </div>
    );
  }

  return (
    <>
      <ProfileEditLayout
        isMentor={isMentorRole}
        isSaving={isSaving}
        onBack={handleGoToPrev}
      >
        <Form {...form}>
          <form
            ref={formRef}
            id={EDIT_PROFILE_FORM_ID}
            data-clarity-mask="true"
            onSubmit={handleFormSubmit}
            className="space-y-8"
          >
            <ProfileEditBasicInfo
              form={form}
              isMentor={isMentorRole}
              userName={userDto?.name ?? undefined}
              locationOptions={locationOptions}
              industries={industries}
              onAvatarFileChange={handleAvatarFileChange}
              onSelectPresetAvatar={handleSelectPresetAvatar}
            />

            <ProfileEditAboutSection form={form} isMentor={isMentorRole} />

            {isMentorRole ? (
              <div
                id="mentor-expertise"
                className={`border-background-border space-y-8 border-t pt-8 ${CHAPTER_SCROLL_MARGIN}`}
              >
                <Section
                  id="have_topic"
                  variant="option-a"
                  noBorderTop
                  title="我能提供的服務"
                  required
                  subtitle="選擇最有把握協助的項目。建議選擇 2–4 項。"
                >
                  <CategoryMultiSelectField
                    form={form}
                    name="have_topic"
                    categories={haveTopicCategories}
                    maxSelected={10}
                    addLabel="新增服務"
                    searchPlaceholder="搜尋服務"
                  />
                </Section>

                <Section
                  id="have_skill"
                  variant="option-a"
                  noBorderTop
                  title="專業能力"
                  required
                  subtitle="加入學員可能搜尋的技能。建議選擇 3–8 項。"
                >
                  <CategoryMultiSelectField
                    form={form}
                    name="have_skill"
                    categories={haveSkillCategories}
                    maxSelected={10}
                    addLabel="新增技能"
                    searchPlaceholder="搜尋專業能力"
                  />
                </Section>
              </div>
            ) : (
              <div id="mentee-preferences" className={CHAPTER_SCROLL_MARGIN}>
                <MenteePreferenceSection
                  form={form}
                  wantPositionCategories={wantPositionCategories}
                  wantSkillCategories={wantSkillCategories}
                  wantTopicCategories={wantTopicCategories}
                  required={!isDualTrackV2Enabled()}
                  // Skills and topics can be left empty here (#1009 Q12).
                  requirePreferences={false}
                />
              </div>
            )}

            <div id="work_experiences" className={CHAPTER_SCROLL_MARGIN}>
              <LazyJobExperienceSection
                industries={industries}
                locations={locations}
                form={form}
                isMentor={isMentorRole}
              />
            </div>

            <div id="educations" className={CHAPTER_SCROLL_MARGIN}>
              <LazyEducationSection form={form} isMentor={isMentorRole} />
            </div>

            <LazyLinksSection
              id="links"
              form={form}
              className={CHAPTER_SCROLL_MARGIN}
            />
          </form>
        </Form>
      </ProfileEditLayout>

      {unsavedChangesDialog}
    </>
  );
}
