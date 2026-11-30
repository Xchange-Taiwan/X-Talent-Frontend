'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';

import { StepFormShell } from '@/components/form-stepper/StepFormShell';
import { AvatarSection } from '@/components/profile/edit/AvatarSection';
import { CategoryMultiSelectField } from '@/components/profile/edit/CategoryMultiSelectField';
import {
  ComboboxField,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/profile/edit/Fields';
import { MentorGuidelinesCard } from '@/components/profile/edit/MentorGuidelinesCard';
import {
  Section,
  SectionLayoutProvider,
} from '@/components/profile/edit/Section';
import { Form } from '@/components/ui/form';
import { totalWorkSpanOptions } from '@/constant/seniority';
import type {
  ProfileFormContext,
  useProfileEditorSession,
} from '@/hooks/user/profile/useProfileEditorSession';
import { useStepForm } from '@/hooks/useStepForm';
import { trackFormValidationFailed } from '@/lib/analytics';
import {
  isGooglePrefillAvatarUrl,
  isPresetAvatarUrl,
} from '@/lib/avatar/avatarUrl';
import type { Category } from '@/types/category';
import type { IndustryOption } from '@/types/tagCatalog';

import { fieldToDomId, MENTOR_ONBOARDING_STEPS } from './mentorOnboardingSteps';

const JobExperienceSection = dynamic(
  async () => {
    const m = await import('@/components/profile/edit/JobExperienceSection');
    return { default: m.JobExperienceSection };
  },
  {
    ssr: false,
    loading: () => (
      <div className="bg-muted h-40 w-full animate-pulse rounded" />
    ),
  }
);

const EducationSection = dynamic(
  async () => {
    const m =
      await import('@/components/profile/edit/educationSection/educationSection');
    return { default: m.EducationSection };
  },
  {
    ssr: false,
    loading: () => (
      <div className="bg-muted h-40 w-full animate-pulse rounded" />
    ),
  }
);

const LinksSection = dynamic(
  async () => {
    const m = await import('@/components/profile/edit/LinkSection');
    return { default: m.LinksSection };
  },
  {
    ssr: false,
    loading: () => (
      <div className="bg-muted h-32 w-full animate-pulse rounded" />
    ),
  }
);

const LINKEDIN_EXCLUDED = ['linkedin'] as const;

function NameLengthCounter({ form }: { form: ProfileFormContext }) {
  const watchedName = useWatch({ control: form.control, name: 'name' });
  const len = typeof watchedName === 'string' ? watchedName.length : 0;
  return (
    <span className="text-text-tertiary text-xs tabular-nums">{len}/20</span>
  );
}

function AboutLengthCounter({ form }: { form: ProfileFormContext }) {
  const watchedAbout = useWatch({ control: form.control, name: 'about' });
  const len = typeof watchedAbout === 'string' ? watchedAbout.length : 0;
  return (
    <span className="text-text-tertiary text-xs tabular-nums">{len} 字</span>
  );
}

function RealPhotoHint({ form }: { form: ProfileFormContext }) {
  const watchedAvatar = useWatch({ control: form.control, name: 'avatar' });
  const watchedAvatarFile = useWatch({
    control: form.control,
    name: 'avatarFile',
  });

  if (watchedAvatarFile) return null;

  if (isGooglePrefillAvatarUrl(watchedAvatar)) {
    return (
      <p className="text-text-tertiary max-w-[260px] text-xs leading-relaxed">
        請確認預填頭像為本人真實照片，或點擊更換照片。
      </p>
    );
  }

  if (!watchedAvatar || isPresetAvatarUrl(watchedAvatar)) {
    return (
      <p className="text-text-tertiary max-w-[260px] text-xs leading-relaxed">
        成為導師需使用本人真實照片，請點擊相機圖示上傳照片。
      </p>
    );
  }

  return null;
}

function Greeting({ form }: { form: ProfileFormContext }) {
  const watchedName = useWatch({ control: form.control, name: 'name' });
  const name = typeof watchedName === 'string' ? watchedName.trim() : '';
  return name ? <>Hi {name}</> : null;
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
}: MentorOnboardingWizardProps) {
  const stepper = useStepForm({
    form,
    steps: MENTOR_ONBOARDING_STEPS,
    initialIndex: initialStepIndex,
  });
  const { currentStep, currentIndex, isFirstStep, isLastStep } = stepper;

  const watchedAgreedGuidelines = useWatch({
    control: form.control,
    name: 'agreed_guidelines',
  });
  const guidelinesError = form.formState.errors.agreed_guidelines?.message;

  const sectionLayout = useMemo(
    () => ({ stacked: true, hiddenTitles: [currentStep.title] }),
    [currentStep.title]
  );

  // A field to scroll to once its step has mounted (after jumping back).
  const pendingScrollFieldRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);
  // True from the final full validation until the save settles, so 上一步
  // cannot move pages underneath an in-flight submit.
  const [isFinalizing, setIsFinalizing] = useState(false);

  useEffect(() => {
    const field = pendingScrollFieldRef.current;
    if (!field || typeof window === 'undefined') return undefined;
    pendingScrollFieldRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(fieldToDomId(field))
        ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentIndex]);

  const scrollToField = (field: string, stepIndex: number) => {
    if (stepIndex !== currentIndex) {
      pendingScrollFieldRef.current = field;
      return;
    }
    document
      .getElementById(fieldToDomId(field))
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  };

  const reportStepErrors = (stepIndex: number, track = true) => {
    const step = MENTOR_ONBOARDING_STEPS[stepIndex];
    if (!step) return;
    const invalid = step.fields.filter(
      (field) => form.getFieldState(field).invalid
    );
    if (track) {
      trackFormValidationFailed({
        feature: 'profile',
        formId: 'mentor_onboarding',
        invalidKeys: invalid,
        step: stepIndex + 1,
      });
    }
    const first = invalid[0];
    if (first && typeof document !== 'undefined') {
      scrollToField(first, stepIndex);
    }
  };

  /** Sends the user to the first step that holds an error. */
  const returnToFirstInvalidStep = (track = true): boolean => {
    const invalidIndex = stepper.findFirstInvalidStepIndex();
    if (invalidIndex < 0) return false;
    stepper.markStepAttempted(invalidIndex);
    reportStepErrors(invalidIndex, track);
    if (invalidIndex !== currentIndex) stepper.goTo(invalidIndex);
    return true;
  };

  const handleNext = async () => {
    // Ignore clicks while saving, while a step is validating, and right after
    // the page changed (the second click of a double click on step 5 must not
    // press 完成建立 on step 6).
    if (isSaving || isSubmittingRef.current || !stepper.canAdvance()) return;
    if (!isLastStep) {
      const advanced = await stepper.goNext();
      if (!advanced) reportStepErrors(currentIndex);
      return;
    }

    isSubmittingRef.current = true;
    setIsFinalizing(true);
    try {
      // Last page: make sure nothing on an earlier page became invalid, and
      // send the user back there instead of failing on a hidden field.
      const allValid = await form.trigger();
      if (!allValid && returnToFirstInvalidStep()) return;

      await onSubmit();

      // The save itself can attach an error to an earlier step's field
      // (e.g. the avatar upload failing reports on 真人頭像 in step 2 with no
      // toast). Bring the user back there so the error is visible. This is a
      // save failure, not a validation failure, so it is not tracked as one.
      returnToFirstInvalidStep(false);
    } finally {
      isSubmittingRef.current = false;
      setIsFinalizing(false);
    }
  };

  const handlePrev = () => {
    if (isFirstStep) {
      onExit();
      return;
    }
    stepper.goPrev();
  };

  return (
    <Form {...form}>
      <form
        ref={formRef}
        id="edit-profile-form"
        data-clarity-mask="true"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleNext();
        }}
      >
        <StepFormShell
          steps={MENTOR_ONBOARDING_STEPS}
          currentIndex={currentIndex}
          eyebrow="建立導師資料"
          greeting={currentIndex > 0 ? <Greeting form={form} /> : undefined}
          onPrev={handlePrev}
          onNext={() => void handleNext()}
          isSubmitting={isSaving}
          prevDisabled={isFinalizing}
        >
          <SectionLayoutProvider value={sectionLayout}>
            {currentStep.id === 'identity' && (
              <>
                <Section
                  id="name"
                  variant="inline"
                  title="姓名"
                  required
                  requiredPosition="suffix"
                  headerAction={<NameLengthCounter form={form} />}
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
                  id={fieldToDomId('links.linkedin')}
                  variant="inline"
                  title="LinkedIn 個人頁連結"
                  required
                  requiredPosition="suffix"
                  subtitle="會顯示在你的導師頁，方便學員認識你的經歷。"
                >
                  <TextField
                    control={form.control}
                    name="links.linkedin"
                    autoComplete="url"
                    placeholder="https://www.linkedin.com/in/yourname"
                  />
                </Section>
              </>
            )}

            {currentStep.id === 'basic' && (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                  <AvatarSection
                    id="avatarFile"
                    variant="compact"
                    control={form.control}
                    name="avatarFile"
                    isMentor
                    userName={userName}
                    onFileChange={onAvatarFileChange}
                  />
                  <div className="space-y-1">
                    <p className="text-text-primary text-sm font-bold">
                      真人頭像
                      <span
                        className="text-status-error-default ml-1"
                        aria-hidden="true"
                      >
                        *
                      </span>
                    </p>
                    <RealPhotoHint form={form} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <Section
                    id="location"
                    variant="inline"
                    title="地區"
                    required
                    requiredPosition="suffix"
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
                    title="工作年資"
                    required
                    requiredPosition="suffix"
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
                    requiredPosition="suffix"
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
                  requiredPosition="suffix"
                  headerAction={<AboutLengthCounter form={form} />}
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
              <>
                <Section
                  id="have_topic"
                  variant="option-a"
                  noBorderTop
                  title="我能提供的服務"
                  required
                  requiredPosition="suffix"
                  subtitle="至少選擇 1 項，最多 10 項。建議選擇 2–4 項。"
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
                  requiredPosition="suffix"
                  subtitle="至少選擇 1 項，最多 10 項。建議選擇 3–8 項。"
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
              </>
            )}

            {currentStep.id === 'work' && (
              <div id="work_experiences">
                <JobExperienceSection
                  industries={[...industries]}
                  locations={locations}
                  form={form}
                  isMentor
                />
              </div>
            )}

            {currentStep.id === 'education' && (
              <div id="educations">
                <EducationSection form={form} isMentor />
              </div>
            )}

            {currentStep.id === 'links' && (
              <>
                <p className="text-text-tertiary text-sm">
                  以下皆為選填，會顯示在你的導師頁。
                </p>
                <LinksSection
                  id="links"
                  form={form}
                  excludePlatforms={LINKEDIN_EXCLUDED}
                />
              </>
            )}
          </SectionLayoutProvider>
        </StepFormShell>
        {/*
          Implicit submission: browsers only submit on Enter when the form
          has a submit button (or a single text input). This visually hidden
          button lets Enter advance the step; the form's onSubmit routes it
          through handleNext.
        */}
        <button
          type="submit"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        >
          下一步
        </button>
      </form>
    </Form>
  );
}
