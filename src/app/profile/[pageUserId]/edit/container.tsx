'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AvatarSection } from '@/components/profile/edit/AvatarSection';
import { CategoryMultiSelectField } from '@/components/profile/edit/CategoryMultiSelectField';
import {
  EditPageHeader,
  EditSaveBar,
} from '@/components/profile/edit/EditPageHeader';
import { FieldLengthCounter } from '@/components/profile/edit/FieldLengthCounter';
import {
  ComboboxField,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/profile/edit/Fields';
import {
  LazyEducationSection,
  LazyJobExperienceSection,
  LazyLinksSection,
} from '@/components/profile/edit/lazySections';
import { MenteePreferenceSection } from '@/components/profile/edit/MenteePreferenceSection';
import { ProfileEditChapterNav } from '@/components/profile/edit/ProfileEditChapterNav';
import { Section } from '@/components/profile/edit/Section';
import { useScrolledPast } from '@/components/profile/edit/useScrolledPast';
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
import { totalWorkSpanOptions } from '@/constant/seniority';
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

/**
 * Chapter targets clear the fixed site header (70px) on desktop, plus the
 * sticky horizontal chapter strip on mobile (#1007).
 */
const CHAPTER_SCROLL_MARGIN = 'scroll-mt-[150px] lg:scroll-mt-[100px]';

const COVER_GRADIENT_CLASSES =
  'bg-[linear-gradient(105deg,hsl(var(--color-auth-gradient-1)),hsl(var(--color-auth-gradient-2))_56%,hsl(var(--color-auth-gradient-3)))]';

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

  // #1007: the page header scrolls away; once it is out of view the bottom
  // save bar slides in with the same 取消 / 儲存 handlers.
  const [pageHeader, setPageHeader] = useState<HTMLElement | null>(null);
  const isSaveBarVisible = useScrolledPast(pageHeader);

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
    <div>
      <EditPageHeader
        ref={setPageHeader}
        isSaving={isSaving}
        onBack={handleGoToPrev}
        isMentorOnboarding={isMentorOnboarding}
        isMentor={isMentorRole}
      />

      <div
        data-testid="profile-edit-shell"
        className="mx-auto flex max-w-[1160px] flex-col px-5 pb-10 sm:px-6 lg:flex-row lg:items-start lg:gap-12 lg:px-8 lg:pt-8 lg:pb-16"
      >
        <ProfileEditChapterNav
          isMentor={isMentorRole}
          className="mb-6 lg:mb-0"
        />

        <div className="min-w-0 flex-1">
          <Form {...form}>
            <form
              ref={formRef}
              id="edit-profile-form"
              data-clarity-mask="true"
              onSubmit={handleFormSubmit}
              className="space-y-8"
            >
              <div id="basic-info" className={CHAPTER_SCROLL_MARGIN}>
                <div
                  aria-hidden="true"
                  data-testid="profile-edit-cover"
                  className={`h-12 w-full rounded-xl sm:h-[72px] ${COVER_GRADIENT_CLASSES}`}
                />

                {/* Avatar beside the name at every width (64px / 88px). */}
                <div
                  data-testid="profile-edit-identity"
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 pt-5 pb-7 sm:gap-7 sm:pt-6"
                >
                  <div className="flex flex-col items-start">
                    <AvatarSection
                      id="avatarFile"
                      variant="compact"
                      control={form.control}
                      name="avatarFile"
                      isMentor={isMentorRole}
                      userName={userDto?.name ?? undefined}
                      onFileChange={handleAvatarFileChange}
                      onSelectPresetAvatar={
                        isMentorRole ? undefined : handleSelectPresetAvatar
                      }
                    />
                  </div>

                  <Section
                    id="name"
                    variant="inline"
                    className="flex-1"
                    title="姓名"
                    required
                    requiredPosition="suffix"
                    headerAction={
                      <FieldLengthCounter
                        control={form.control}
                        name="name"
                        max={20}
                      />
                    }
                  >
                    <TextField
                      control={form.control}
                      name="name"
                      maxLength={20}
                      autoComplete="name"
                      placeholder="請填入您的姓名"
                      className="h-auto min-h-[48px] px-2.5 py-2.5 text-base font-medium tracking-[0.02em] sm:min-h-[52px] sm:px-3.5 sm:text-xl md:text-xl"
                    />
                  </Section>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5 md:grid-cols-[1fr_1fr_1.2fr]">
                  <Section
                    id="location"
                    variant="inline"
                    title="地區"
                    required={isMentorRole}
                  >
                    <ComboboxField
                      form={form}
                      name="location"
                      placeholder="選擇地區"
                      searchPlaceholder="搜尋地區"
                      options={locationOptions}
                    />
                  </Section>

                  <Section
                    id="years_of_experience"
                    variant="inline"
                    title="經驗"
                    required={isMentorRole}
                  >
                    <SelectField
                      form={form}
                      name="years_of_experience"
                      placeholder="選擇工作年資"
                      options={totalWorkSpanOptions}
                    />
                  </Section>

                  <Section
                    id="industry"
                    variant="inline"
                    className="sm:col-span-2 md:col-span-1"
                    title="產業"
                    required={isMentorRole}
                  >
                    <SelectField
                      form={form}
                      name="industry"
                      placeholder="選擇產業"
                      options={industries.map((i) => ({
                        value: i.subject_group,
                        label: i.subject,
                      }))}
                    />
                  </Section>
                </div>
              </div>

              <Section
                id="about"
                variant="option-a"
                className={CHAPTER_SCROLL_MARGIN}
                title="關於我"
                required={isMentorRole}
                headerAction={
                  <FieldLengthCounter control={form.control} name="about" />
                }
              >
                <TextareaField
                  control={form.control}
                  name="about"
                  rows={7}
                  className="min-h-40 rounded-lg px-3.5 py-3"
                  placeholder={
                    isMentorRole
                      ? '介紹目前工作、能協助的問題與成為 Mentor 的原因。建議 150–300 字。'
                      : '介紹自己、目前的方向與希望交流的內容…'
                  }
                />
              </Section>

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
        </div>
      </div>

      {/* Last child of the page: sticky to the viewport bottom while the
          editor scrolls, then parked after the last field (#1007). */}
      <EditSaveBar
        visible={isSaveBarVisible}
        isSaving={isSaving}
        onBack={handleGoToPrev}
        isMentorOnboarding={isMentorOnboarding}
        isMentor={isMentorRole}
      />

      {unsavedChangesDialog}
    </div>
  );
}
