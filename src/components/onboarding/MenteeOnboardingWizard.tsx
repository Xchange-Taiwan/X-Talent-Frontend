'use client';

import { type RefObject, useEffect, useMemo, useRef } from 'react';
import { type UseFormReturn, useWatch } from 'react-hook-form';

import { StepFormShell } from '@/components/form-stepper/StepFormShell';
import { AvatarSection } from '@/components/profile/edit/AvatarSection';
import {
  ComboboxField,
  SelectField,
  TextField,
} from '@/components/profile/edit/Fields';
import { MenteeDirectionPreferenceSection } from '@/components/profile/edit/MenteeDirectionPreferenceSection';
import {
  Section,
  SectionLayoutProvider,
} from '@/components/profile/edit/Section';
import { Form } from '@/components/ui/form';
import { totalWorkSpanOptions } from '@/constant/seniority';
import { useStepFormController } from '@/hooks/useStepFormController';
import { trackEvent, trackFormValidationFailed } from '@/lib/analytics';
import type { MenteeDirectionMap } from '@/lib/profile/menteeDirectionPreference';
import type { ProfileFormValues } from '@/schemas/profileSchema';
import type { Category } from '@/types/category';
import type { IndustryOption } from '@/types/tagCatalog';

import { MENTEE_ONBOARDING_STEPS } from './menteeOnboardingSteps';

type OnboardingForm = UseFormReturn<ProfileFormValues>;

function NameLengthCounter({ form }: { form: OnboardingForm }) {
  const watchedName = useWatch({ control: form.control, name: 'name' });
  const len = typeof watchedName === 'string' ? watchedName.length : 0;
  return (
    <span className="text-text-tertiary text-xs tabular-nums">{len} / 20</span>
  );
}

export interface MenteeOnboardingWizardProps {
  form: OnboardingForm;
  formRef?: RefObject<HTMLFormElement>;
  locationOptions: { value: string; label: string }[];
  industries: readonly IndustryOption[];
  wantPositionCategories: Category[];
  wantSkillCategories: Category[];
  wantTopicCategories: Category[];
  directionMap: MenteeDirectionMap;
  onDirectionMapChange: (next: MenteeDirectionMap) => void;
  onAvatarFileChange: (file: File) => void;
  onSelectPresetAvatar: (presetUrlOrCode: string) => void;
  isSubmitting: boolean;
  /** The page's existing submit handler; called once on the last step. */
  onSubmit: () => Promise<void>;
  /** Storybook / tests only. */
  initialStepIndex?: number;
}

/**
 * Registration onboarding for Mentees as a four-step wizard (#993):
 * 個人資料 → 職涯背景 → 探索職位 → 交流偏好. It renders the same onboarding form
 * and submit handler as the single page, so the saved data, redirect to the
 * completion card and validation rules are unchanged.
 */
export function MenteeOnboardingWizard({
  form,
  formRef,
  locationOptions,
  industries,
  wantPositionCategories,
  wantSkillCategories,
  wantTopicCategories,
  directionMap,
  onDirectionMapChange,
  onAvatarFileChange,
  onSelectPresetAvatar,
  isSubmitting,
  onSubmit,
  initialStepIndex = 0,
}: MenteeOnboardingWizardProps) {
  const { stepper, handleNext, handlePrev, isFinalizing, canGoBack } =
    useStepFormController({
      form,
      steps: MENTEE_ONBOARDING_STEPS,
      initialIndex: initialStepIndex,
      isSaving: isSubmitting,
      onSubmit,
      onStepInvalid: ({ stepIndex, invalidKeys }) =>
        trackFormValidationFailed({
          feature: 'onboarding',
          formId: 'mentee_onboarding',
          invalidKeys,
          step: stepIndex + 1,
        }),
    });
  const { currentStep, currentIndex } = stepper;

  // Step 1 is reported by useOnboardingForm on mount; report each later step
  // once (not again on 上一步 / jump back) so the funnel shows drop-off.
  const reportedStepsRef = useRef(new Set<number>([0]));
  useEffect(() => {
    if (reportedStepsRef.current.has(currentIndex)) return;
    reportedStepsRef.current.add(currentIndex);
    trackEvent({
      name: 'onboarding_step_viewed',
      feature: 'onboarding',
      metadata: { step: currentIndex + 1, role: 'mentee' },
    });
  }, [currentIndex]);

  const watchedName = useWatch({ control: form.control, name: 'name' });
  const trimmedName = typeof watchedName === 'string' ? watchedName.trim() : '';

  const sectionLayout = useMemo(
    () => ({ stacked: true, hiddenTitles: [currentStep.title] }),
    [currentStep.title]
  );

  const industryOptions = useMemo(
    () => industries.map((i) => ({ value: i.subject_group, label: i.subject })),
    [industries]
  );

  return (
    <Form {...form}>
      <form
        ref={formRef}
        data-clarity-mask="true"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleNext();
        }}
      >
        <StepFormShell
          steps={MENTEE_ONBOARDING_STEPS}
          currentIndex={currentIndex}
          eyebrow="歡迎加入 X-Talent"
          greeting={
            currentIndex > 0 && trimmedName ? `Hi ${trimmedName}` : undefined
          }
          onPrev={handlePrev}
          onNext={() => void handleNext()}
          isSubmitting={isSubmitting}
          prevDisabled={isFinalizing}
          showPrev={canGoBack}
        >
          <SectionLayoutProvider value={sectionLayout}>
            {currentStep.id === 'profile' && (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                  <AvatarSection
                    id="avatarFile"
                    variant="compact"
                    control={form.control}
                    name="avatarFile"
                    isMentor={false}
                    userName={
                      typeof watchedName === 'string' && watchedName
                        ? watchedName
                        : undefined
                    }
                    onFileChange={onAvatarFileChange}
                    onSelectPresetAvatar={onSelectPresetAvatar}
                  />
                  <div className="space-y-1">
                    <p className="text-text-primary text-sm font-bold">
                      個人頭像
                    </p>
                    <p className="text-text-tertiary text-xs leading-relaxed">
                      可上傳照片，或點擊頭像選擇預設插畫。
                    </p>
                  </div>
                </div>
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
              </>
            )}

            {currentStep.id === 'career' && (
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
                  requiredPosition="suffix"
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
              <MenteeDirectionPreferenceSection
                form={form}
                wantPositionCategories={wantPositionCategories}
                wantSkillCategories={wantSkillCategories}
                wantTopicCategories={wantTopicCategories}
                directionMap={directionMap}
                onDirectionMapChange={onDirectionMapChange}
                required
                part={
                  currentStep.id === 'positions' ? 'positions' : 'preferences'
                }
              />
            )}
          </SectionLayoutProvider>
        </StepFormShell>
        {/*
          Implicit submission: lets Enter in a text field advance the step;
          the form's onSubmit routes it through handleNext.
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
