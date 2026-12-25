'use client';

import { type RefObject, useMemo } from 'react';
import { type UseFormReturn, useWatch } from 'react-hook-form';

import { StepForm } from '@/components/form-stepper/StepForm';
import { StepHeading } from '@/components/form-stepper/StepHeading';
import { AvatarSection } from '@/components/profile/edit/AvatarSection';
import { FieldLengthCounter } from '@/components/profile/edit/FieldLengthCounter';
import {
  ComboboxField,
  SelectField,
  TextField,
} from '@/components/profile/edit/Fields';
import { MenteePreferenceSection } from '@/components/profile/edit/MenteePreferenceSection';
import { Section } from '@/components/profile/edit/Section';
import { totalWorkSpanOptions } from '@/constant/seniority';
import { useOnboardingDraft } from '@/hooks/user/onboarding/useOnboardingDraft';
import { useOnboardingLeavePrompt } from '@/hooks/user/onboarding/useOnboardingLeavePrompt';
import { useStepFormController } from '@/hooks/useStepFormController';
import { trackFormValidationFailed } from '@/lib/analytics';
import {
  MENTEE_MAX_WANT_POSITIONS,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';
import type { IndustryOption } from '@/types/tagCatalog';

import { MENTEE_ONBOARDING_STEPS } from './menteeOnboardingSteps';
import { OnboardingLeaveDialog } from './OnboardingLeaveDialog';
import { OnboardingResumeDraftLink } from './OnboardingResumeDraftLink';

type OnboardingForm = UseFormReturn<ProfileFormValues>;

export interface MenteeOnboardingWizardProps {
  form: OnboardingForm;
  formRef?: RefObject<HTMLFormElement>;
  locationOptions: { value: string; label: string }[];
  industries: readonly IndustryOption[];
  wantPositionCategories: Category[];
  wantSkillCategories: Category[];
  wantTopicCategories: Category[];
  onAvatarFileChange: (file: File) => void;
  onSelectPresetAvatar: (presetUrlOrCode: string) => void;
  isSubmitting: boolean;
  /** The page's existing submit handler; called once on the last step. */
  onSubmit: () => Promise<void>;
  /** Funnel analytics: called with the 1-based step each time a page shows. */
  onStepViewed?: (step: number) => void;
  /** Storybook / tests only. */
  initialStepIndex?: number;
  /**
   * Turns on the 離開資料建立 prompt and the localStorage draft (#1022). Omit
   * it where the wizard is shown on its own (Storybook, unit tests).
   * `userId` is the logged-in user the draft belongs to; the draft waits
   * while it is still unknown.
   */
  guard?: { userId: string | number | undefined };
  /**
   * The page is still loading who is logged in. The name field is read-only
   * until then: text typed into the server-rendered input is wiped when React
   * takes it over, and the account name is then filled in instead (#1067).
   */
  isAccountLoading?: boolean;
}

const POSITIONS_HEADING_ID = 'mentee-positions-heading';

/**
 * Registration onboarding for Mentees as a four-step wizard (#993):
 * 個人資料 → 職涯背景 → 探索職位 → 交流偏好. 探索職位 lists every position as
 * grouped checkboxes on the page (#1014). It renders the same onboarding form
 * and submit handler as the single page, so the saved data, redirect to the
 * completion card and validation rules are unchanged.
 */
const MENTEE_STEP_ANALYTICS = {
  formId: 'mentee_onboarding',
  feature: 'onboarding',
} as const;

export function MenteeOnboardingWizard({
  form,
  formRef,
  locationOptions,
  industries,
  wantPositionCategories,
  wantSkillCategories,
  wantTopicCategories,
  onAvatarFileChange,
  onSelectPresetAvatar,
  isSubmitting,
  onSubmit,
  onStepViewed,
  initialStepIndex = 0,
  guard,
  isAccountLoading = false,
}: MenteeOnboardingWizardProps) {
  const leavePrompt = useOnboardingLeavePrompt(Boolean(guard));
  const controller = useStepFormController({
    form,
    steps: MENTEE_ONBOARDING_STEPS,
    initialIndex: initialStepIndex,
    isSaving: isSubmitting,
    onSubmit,
    onStepViewed: ({ stepIndex }) => onStepViewed?.(stepIndex + 1),
    onStepInvalid: ({ stepIndex, invalidKeys }) =>
      trackFormValidationFailed({
        feature: 'onboarding',
        formId: 'mentee_onboarding',
        invalidKeys,
        step: stepIndex + 1,
      }),
  });
  const { currentStep } = controller.stepper;
  const draft = useOnboardingDraft({
    userId: guard?.userId,
    role: 'mentee',
    form,
    currentIndex: controller.stepper.currentIndex,
    totalSteps: MENTEE_ONBOARDING_STEPS.length,
    goTo: controller.stepper.goTo,
    enabled: Boolean(guard),
  });

  const watchedName = useWatch({ control: form.control, name: 'name' });
  const watchedPositions = useWatch({
    control: form.control,
    name: 'want_position',
  });

  const industryOptions = useMemo(
    () => industries.map((i) => ({ value: i.subject_group, label: i.subject })),
    [industries]
  );

  return (
    <>
      <StepForm
        form={form}
        controller={controller}
        steps={MENTEE_ONBOARDING_STEPS}
        formRef={formRef}
        analytics={MENTEE_STEP_ANALYTICS}
        heading={
          // Bonny's step 3 prototype (#1021): the heading asks the question, shows
          // the count right after it and keeps the red * (the position is still
          // required). The other steps show their plain title.
          currentStep.id === 'positions' ? (
            <StepHeading
              id={POSITIONS_HEADING_ID}
              title="你想探索什麼職位？"
              required
              subtitle="可複選"
              aside={
                <span
                  aria-live="polite"
                  aria-atomic="true"
                  className="text-text-secondary shrink-0 text-sm leading-5 tabular-nums"
                >
                  已選 {watchedPositions?.length ?? 0} /{' '}
                  {MENTEE_MAX_WANT_POSITIONS}
                </span>
              }
            />
          ) : undefined
        }
        isSubmitting={isSubmitting}
      >
        {currentStep.id === 'profile' && (
          <>
            {/*
            Bonny 12/09 prototype (#1015): the avatar, 個人頭像, the outlined
            編輯頭像 pill and the hint are one trigger that opens the dialog with
            上傳照片 and the preset illustrations.
          */}
            <AvatarSection
              id="avatarFile"
              variant="onboarding"
              control={form.control}
              name="avatarFile"
              isMentor={false}
              userName={
                typeof watchedName === 'string' && watchedName
                  ? watchedName
                  : undefined
              }
              hint="可上傳照片，或點擊頭像選擇預設插畫。"
              onFileChange={onAvatarFileChange}
              onSelectPresetAvatar={onSelectPresetAvatar}
            />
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
                readOnly={isAccountLoading}
              />
            </Section>
            {draft.canResume && (
              <OnboardingResumeDraftLink
                onClick={draft.resume}
                followsFieldError={Boolean(form.formState.errors.name)}
              />
            )}
          </>
        )}

        {currentStep.id === 'career' && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Section id="location" variant="inline" title="地區" required>
              <ComboboxField
                form={form}
                name="location"
                placeholder="請選擇"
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
                placeholder="請選擇您的年資區間"
                options={totalWorkSpanOptions}
              />
            </Section>
            <Section
              id="industry"
              variant="inline"
              className="sm:col-span-2"
              title="產業"
              optional
            >
              <SelectField
                form={form}
                name="industry"
                placeholder="請選擇"
                options={industryOptions}
              />
            </Section>
          </div>
        )}

        {(currentStep.id === 'positions' ||
          currentStep.id === 'preferences') && (
          <MenteePreferenceSection
            form={form}
            wantPositionCategories={wantPositionCategories}
            wantSkillCategories={wantSkillCategories}
            wantTopicCategories={wantTopicCategories}
            required
            part={currentStep.id === 'positions' ? 'positions' : 'preferences'}
            // Step 3 lists every position on the page as grouped checkboxes
            // (#996 / #1014); step 4 has the two 「＋新增」 fields side by side
            // with a centered dialog picker (#1021).
            positionPicker="checklist"
            positionHeadingId={POSITIONS_HEADING_ID}
            preferencePicker="dialog"
            // No height cap and no scroller of its own: the card's content area
            // scrolls (#1020). The list's default overflow-y-auto
            // overscroll-contain would be a scroller that cannot scroll, which
            // swallows the mouse wheel while the pointer is over the list
            // instead of passing it on to the card.
            positionListClassName="overflow-visible overscroll-auto"
          />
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
