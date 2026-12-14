'use client';

import { useRef } from 'react';
import { useWatch } from 'react-hook-form';

import { StepForm, useNameGreeting } from '@/components/form-stepper/StepForm';
import { StepHeading } from '@/components/form-stepper/StepHeading';
import { OnboardingLeaveDialog } from '@/components/onboarding/OnboardingLeaveDialog';
import { OnboardingResumeDraftLink } from '@/components/onboarding/OnboardingResumeDraftLink';
import {
  AvatarFieldError,
  AvatarSection,
} from '@/components/profile/edit/AvatarSection';
import { CategoryMultiSelectField } from '@/components/profile/edit/CategoryMultiSelectField';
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
import { MentorGuidelinesCard } from '@/components/profile/edit/MentorGuidelinesCard';
import { OnboardingPickerField } from '@/components/profile/edit/OnboardingPickerField';
import { RequiredIndicator } from '@/components/profile/edit/RequiredIndicator';
import { Section } from '@/components/profile/edit/Section';
import { totalWorkSpanOptions } from '@/constant/seniority';
import { useOnboardingDraft } from '@/hooks/user/onboarding/useOnboardingDraft';
import { useOnboardingLeavePrompt } from '@/hooks/user/onboarding/useOnboardingLeavePrompt';
import type {
  ProfileFormContext,
  useProfileEditorSession,
} from '@/hooks/user/profile/useProfileEditorSession';
import {
  fieldPathToDomId,
  useStepFormController,
} from '@/hooks/useStepFormController';
import { trackEvent, trackFormValidationFailed } from '@/lib/analytics';
import {
  isGooglePrefillAvatarUrl,
  isPresetAvatarUrl,
} from '@/lib/avatar/avatarUrl';
import { MENTOR_MAX_HAVE_TAGS } from '@/schemas/profileSchema';
import type { Category } from '@/types/category';
import type { IndustryOption } from '@/types/tagCatalog';

import { MENTOR_ONBOARDING_STEPS } from './mentorOnboardingSteps';

const LINKEDIN_EXCLUDED = ['linkedin'] as const;

// Prototype (#1015): 14px / weight 400 / secondary text, 22.4px line height
// (1.6). The hint is only rendered by this wizard's step 2.
const REAL_PHOTO_HINT_CLASSES =
  'text-text-secondary text-sm leading-[1.6] font-normal';

function RealPhotoHint({ form }: { form: ProfileFormContext }) {
  const watchedAvatar = useWatch({ control: form.control, name: 'avatar' });
  const watchedAvatarFile = useWatch({
    control: form.control,
    name: 'avatarFile',
  });

  if (watchedAvatarFile) return null;

  if (isGooglePrefillAvatarUrl(watchedAvatar)) {
    return (
      <p className={REAL_PHOTO_HINT_CLASSES}>
        請確認預填頭像為本人真實照片，或點擊更換照片。
      </p>
    );
  }

  if (!watchedAvatar || isPresetAvatarUrl(watchedAvatar)) {
    return (
      <p className={REAL_PHOTO_HINT_CLASSES}>
        成為導師需使用本人真實照片，請點擊相機圖示上傳照片。
      </p>
    );
  }

  return null;
}

export interface MentorOnboardingWizardProps {
  form: ProfileFormContext;
  formRef?: ReturnType<typeof useProfileEditorSession>['formRef'];
  userName?: string;
  locationOptions: { value: string; label: string }[];
  locations: { value: string; text: string }[];
  industries: readonly IndustryOption[];
  haveTopicCategories: Category[];
  haveSkillCategories: Category[];
  isSaving: boolean;
  onAvatarFileChange: (file: File) => void;
  /** The page's existing submit handler; called once on the last step. */
  onSubmit: () => unknown;
  /** Called by 上一步 on the first step (leave the flow). */
  onExit: () => void;
  /** Storybook / tests only. */
  initialStepIndex?: number;
  /**
   * Turns on the 離開資料建立 prompt and the localStorage draft (#1022); the
   * prompt also covers 上一步 on the first step. Omit it where the wizard is
   * shown on its own (Storybook, unit tests). `userId` is the logged-in user
   * the draft belongs to.
   */
  guard?: { userId: string | number | undefined };
}

/**
 * First-time mentor creation (D-1) as a six-step wizard (#992). It renders
 * the same form instance the single-page editor used, so values, validation
 * rules and the save request are unchanged; only the presentation is split
 * into pages.
 */
export function MentorOnboardingWizard({
  form,
  formRef,
  userName,
  locationOptions,
  locations,
  industries,
  haveTopicCategories,
  haveSkillCategories,
  isSaving,
  onAvatarFileChange,
  onSubmit,
  onExit,
  initialStepIndex = 0,
  guard,
}: MentorOnboardingWizardProps) {
  const leavePrompt = useOnboardingLeavePrompt(Boolean(guard));
  // Report each wizard page once (1-based), like the mentee wizard does.
  const reportedStepViewsRef = useRef(new Set<number>());
  const controller = useStepFormController({
    form,
    steps: MENTOR_ONBOARDING_STEPS,
    onStepViewed: ({ stepIndex }) => {
      const step = stepIndex + 1;
      if (reportedStepViewsRef.current.has(step)) return;
      reportedStepViewsRef.current.add(step);
      trackEvent({
        name: 'onboarding_step_viewed',
        feature: 'onboarding',
        metadata: { step, role: 'mentor', form_id: 'mentor_onboarding' },
      });
    },
    initialIndex: initialStepIndex,
    isSaving,
    onSubmit,
    onExit: guard ? () => leavePrompt.guardNavigate(onExit) : onExit,
    onStepInvalid: ({ stepIndex, invalidKeys }) =>
      trackFormValidationFailed({
        feature: 'profile',
        formId: 'mentor_onboarding',
        invalidKeys,
        step: stepIndex + 1,
      }),
  });
  const { currentStep } = controller.stepper;
  const draft = useOnboardingDraft({
    userId: guard?.userId,
    role: 'mentor',
    form,
    currentIndex: controller.stepper.currentIndex,
    totalSteps: MENTOR_ONBOARDING_STEPS.length,
    goTo: controller.stepper.goTo,
    enabled: Boolean(guard),
  });

  const greeting = useNameGreeting(form.control, 'name');
  const watchedAgreedGuidelines = useWatch({
    control: form.control,
    name: 'agreed_guidelines',
  });
  const guidelinesError = form.formState.errors.agreed_guidelines?.message;
  const [watchedHaveTopic, watchedHaveSkill] = useWatch({
    control: form.control,
    name: ['have_topic', 'have_skill'],
  });

  return (
    <>
      <StepForm
        form={form}
        controller={controller}
        steps={MENTOR_ONBOARDING_STEPS}
        formRef={formRef}
        formId="edit-profile-form"
        greeting={greeting}
        heading={
          // Bonny's mentor step-3 prototype (#1021): a left-aligned heading with
          // no greeting; the other steps keep the centered title.
          currentStep.id === 'expertise' ? (
            <StepHeading title={currentStep.title} />
          ) : undefined
        }
        isSubmitting={isSaving}
        // The mentor prototype's phone layout has 48px / 16px buttons.
        actionSize="large"
      >
        {currentStep.id === 'identity' && (
          <>
            <Section
              id="name"
              variant="inline"
              title="姓名"
              required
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
                placeholder="請輸入姓名"
              />
            </Section>
            <Section
              id={fieldPathToDomId('links.linkedin')}
              variant="inline"
              title="LinkedIn 個人頁連結"
              required
              subtitle="會顯示在你的導師頁，方便學員認識你的經歷。"
            >
              <TextField
                control={form.control}
                name="links.linkedin"
                autoComplete="url"
                placeholder="https://www.linkedin.com/in/yourname"
              />
            </Section>
            {draft.canResume && (
              <OnboardingResumeDraftLink
                onClick={draft.resume}
                followsFieldError={Boolean(
                  form.formState.errors.links?.linkedin
                )}
              />
            )}
          </>
        )}

        {currentStep.id === 'basic' && (
          <>
            {/* Prototype (#1015): avatar and text stay side by side on mobile. */}
            <div>
              <div className="flex items-center gap-4 sm:gap-7">
                <AvatarSection
                  id="avatarFile"
                  variant="onboarding"
                  control={form.control}
                  name="avatarFile"
                  isMentor
                  userName={userName}
                  onFileChange={onAvatarFileChange}
                  inlineError={false}
                />
                {/* The text column takes the width left of the avatar (prototype). */}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-text-primary text-sm font-medium">
                    真人頭像
                    <RequiredIndicator position="suffix" />
                  </p>
                  <RealPhotoHint form={form} />
                </div>
              </div>
              {/* The avatar error is its own full-width row under the avatar and
              text, not inside the 64px avatar column: there it overlapped the
              hint at 390 and pushed it around at 1280. Nothing in the row
              above moves when it appears. */}
              <AvatarFieldError
                control={form.control}
                name="avatarFile"
                className="mt-2"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Section id="location" variant="inline" title="地區" required>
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
                title="工作年資"
                required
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
                className="sm:col-span-2"
                title="產業"
                required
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

            <Section
              id="about"
              variant="inline"
              title="關於我"
              required
              headerAction={
                <FieldLengthCounter control={form.control} name="about" />
              }
            >
              <TextareaField
                control={form.control}
                name="about"
                rows={6}
                placeholder="介紹目前工作、能協助的問題與成為 Mentor 的原因。建議 150–300 字。"
              />
            </Section>

            <MentorGuidelinesCard
              id="agreed_guidelines"
              checked={Boolean(watchedAgreedGuidelines)}
              errorMessage={
                typeof guidelinesError === 'string'
                  ? guidelinesError
                  : undefined
              }
              onCheckedChange={(next) =>
                form.setValue('agreed_guidelines', next, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </>
        )}

        {currentStep.id === 'expertise' && (
          // Both fields stay required (red * and the schema); the pickers are the
          // prototype's anchored dropdown (a bottom sheet on phones) (#1021).
          <div className="space-y-6">
            <OnboardingPickerField
              id="have_topic"
              label="我能提供的服務"
              required
              requiredPosition="prefix"
              count={`已選 ${watchedHaveTopic?.length ?? 0} / ${MENTOR_MAX_HAVE_TAGS}`}
              hint="選擇最有把握協助的項目。 建議選擇 2–4 項。"
            >
              <CategoryMultiSelectField
                form={form}
                name="have_topic"
                categories={haveTopicCategories}
                maxSelected={MENTOR_MAX_HAVE_TAGS}
                addLabel="新增服務"
                pickerTitle="搜尋並選擇服務"
                searchPlaceholder="搜尋選項"
                variant="mentor-onboarding"
              />
            </OnboardingPickerField>
            <OnboardingPickerField
              id="have_skill"
              label="專業能力"
              required
              requiredPosition="prefix"
              count={`已選 ${watchedHaveSkill?.length ?? 0} / ${MENTOR_MAX_HAVE_TAGS}`}
              hint="加入學員可能搜尋的技能。 建議選擇 3–8 項。"
            >
              <CategoryMultiSelectField
                form={form}
                name="have_skill"
                categories={haveSkillCategories}
                maxSelected={MENTOR_MAX_HAVE_TAGS}
                addLabel="新增技能"
                pickerTitle="搜尋並選擇技能"
                searchPlaceholder="搜尋選項"
                variant="mentor-onboarding"
              />
            </OnboardingPickerField>
          </div>
        )}

        {currentStep.id === 'work' && (
          <div id="work_experiences">
            <LazyJobExperienceSection
              industries={[...industries]}
              locations={locations}
              form={form}
              isMentor
            />
          </div>
        )}

        {currentStep.id === 'education' && (
          <div id="educations">
            <LazyEducationSection form={form} isMentor />
          </div>
        )}

        {currentStep.id === 'links' && (
          <>
            <p className="text-text-tertiary text-xs leading-relaxed">
              以下皆為選填，會顯示在你的導師頁。
            </p>
            <LazyLinksSection
              id="links"
              form={form}
              excludePlatforms={LINKEDIN_EXCLUDED}
            />
          </>
        )}
      </StepForm>
      {guard && (
        <OnboardingLeaveDialog
          open={leavePrompt.isOpen}
          onStay={leavePrompt.stay}
          onLeave={leavePrompt.leave}
        />
      )}
    </>
  );
}
