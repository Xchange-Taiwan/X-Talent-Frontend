'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

import { EDIT_PROFILE_FORM_ID } from '@/components/profile/edit/editorLayout';
import { PROFILE_EDIT_LAZY_SECTIONS } from '@/components/profile/edit/lazySections';
import {
  ProfileEditAboutSection,
  ProfileEditBasicInfo,
} from '@/components/profile/edit/ProfileEditBasicInfo';
import {
  ProfileEditMenteeChapters,
  ProfileEditMentorChapters,
} from '@/components/profile/edit/ProfileEditChapters';
import { ProfileEditLayout } from '@/components/profile/edit/ProfileEditLayout';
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
import { tagGroupsToCategories } from '@/lib/profile/categoryGrouping';
import { hasMentorOnboardingFlag } from '@/lib/routes';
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
  const isMentorOnboarding = hasMentorOnboardingFlag(searchParams);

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
    draftUserId,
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
          {/* X-Tracker #1038: footer buttons only; X / Esc / backdrop are not
              counted. Leaving is a click count, not a confirmed navigation. */}
          <Button
            variant="outline"
            onClick={cancelLeave}
            data-analytics-click="profile_edit_leave_stay"
            data-analytics-feature="profile"
            data-analytics-location="profile_edit_leave_dialog"
          >
            繼續編輯
          </Button>
          <Button
            variant="destructive"
            onClick={confirmLeave}
            data-analytics-click="profile_edit_leave_confirm"
            data-analytics-feature="profile"
            data-analytics-location="profile_edit_leave_dialog"
          >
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
      <div className="bg-background-onboarding">
        <MentorOnboardingWizard
          // A different account starts a fresh wizard (step, draft, prompt).
          key={String(draftUserId ?? 'anonymous')}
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
          // Always-on 離開資料建立 prompt + localStorage draft (#1022); the
          // "unsaved changes" dialog is for editing an existing profile only.
          guard={{ userId: draftUserId }}
        />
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
              <ProfileEditMentorChapters
                form={form}
                industries={industries}
                locations={locations}
                haveTopicCategories={haveTopicCategories}
                haveSkillCategories={haveSkillCategories}
                sections={PROFILE_EDIT_LAZY_SECTIONS}
              />
            ) : (
              <ProfileEditMenteeChapters
                form={form}
                industries={industries}
                locations={locations}
                wantPositionCategories={wantPositionCategories}
                wantSkillCategories={wantSkillCategories}
                wantTopicCategories={wantTopicCategories}
                sections={PROFILE_EDIT_LAZY_SECTIONS}
              />
            )}
          </form>
        </Form>
      </ProfileEditLayout>

      {unsavedChangesDialog}
    </>
  );
}
