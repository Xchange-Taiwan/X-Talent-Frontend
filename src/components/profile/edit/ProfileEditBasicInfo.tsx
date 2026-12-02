'use client';

import React from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { totalWorkSpanOptions } from '@/constant/seniority';
import type { ProfileFormValues } from '@/schemas/profileSchema';

import { AvatarFieldError, AvatarSection } from './AvatarSection';
import {
  CHAPTER_SCROLL_MARGIN,
  PROFILE_EDIT_COUNTER_CLASSES,
  PROFILE_EDIT_COVER_CLASSES,
  PROFILE_EDIT_FIELD_HEADER_CLASSES,
  PROFILE_EDIT_FIELD_TITLE_CLASSES,
  PROFILE_EDIT_IDENTITY_CLASSES,
  PROFILE_EDIT_NAME_INPUT_CLASSES,
  PROFILE_EDIT_NAME_TITLE_CLASSES,
} from './editorLayout';
import { FieldLengthCounter } from './FieldLengthCounter';
import { ComboboxField, SelectField, TextareaField, TextField } from './Fields';
import { PROFILE_EDIT_CHAPTER_IDS } from './ProfileEditChapterNav';
import { Section } from './Section';

export interface ProfileEditBasicInfoProps {
  form: UseFormReturn<ProfileFormValues>;
  isMentor: boolean;
  userName?: string;
  locationOptions: Array<{ value: string; label: string }>;
  industries: Array<{ subject: string; subject_group: string }>;
  onAvatarFileChange?: (file: File) => void;
  onSelectPresetAvatar?: (presetUrl: string) => void;
}

/**
 * 基本資料 chapter of the profile editor (#1007): cover, avatar + name on one
 * row (the avatar error on its own row under them), then 地區 / 經驗 / 產業.
 * Shared by `edit/container.tsx` and the `ProfileEditPage` story.
 */
export function ProfileEditBasicInfo({
  form,
  isMentor,
  userName,
  locationOptions,
  industries,
  onAvatarFileChange,
  onSelectPresetAvatar,
}: ProfileEditBasicInfoProps) {
  return (
    <div
      id={PROFILE_EDIT_CHAPTER_IDS.basicInfo}
      className={CHAPTER_SCROLL_MARGIN}
    >
      <div
        aria-hidden="true"
        data-testid="profile-edit-cover"
        className={PROFILE_EDIT_COVER_CLASSES}
      />

      {/* Avatar beside the name at every width (64px / 88px). */}
      <div
        data-testid="profile-edit-identity"
        className={PROFILE_EDIT_IDENTITY_CLASSES}
      >
        <div className="flex flex-col items-start">
          <AvatarSection
            id="avatarFile"
            variant="compact"
            control={form.control}
            name="avatarFile"
            isMentor={isMentor}
            userName={userName}
            onFileChange={onAvatarFileChange}
            onSelectPresetAvatar={isMentor ? undefined : onSelectPresetAvatar}
            inlineError={false}
          />
        </div>

        <Section
          id="name"
          variant="inline"
          className="flex-1"
          title="姓名"
          titleClassName={PROFILE_EDIT_NAME_TITLE_CLASSES}
          required
          requiredPosition="suffix"
          headerAction={
            <FieldLengthCounter
              control={form.control}
              name="name"
              max={20}
              className={PROFILE_EDIT_COUNTER_CLASSES}
            />
          }
        >
          <TextField
            control={form.control}
            name="name"
            maxLength={20}
            autoComplete="name"
            placeholder="請填入您的姓名"
            className={PROFILE_EDIT_NAME_INPUT_CLASSES}
          />
        </Section>

        {/* Own full-width row, so it never overlaps the name input at 390px. */}
        <AvatarFieldError
          control={form.control}
          name="avatarFile"
          className="col-span-full"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5 md:grid-cols-[1fr_1fr_1.2fr]">
        <Section
          id="location"
          variant="inline"
          title="地區"
          titleClassName={PROFILE_EDIT_FIELD_TITLE_CLASSES}
          headerClassName={PROFILE_EDIT_FIELD_HEADER_CLASSES}
          required={isMentor}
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
          titleClassName={PROFILE_EDIT_FIELD_TITLE_CLASSES}
          headerClassName={PROFILE_EDIT_FIELD_HEADER_CLASSES}
          required={isMentor}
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
          titleClassName={PROFILE_EDIT_FIELD_TITLE_CLASSES}
          headerClassName={PROFILE_EDIT_FIELD_HEADER_CLASSES}
          required={isMentor}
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
  );
}

/** 關於我 chapter of the profile editor (#1007). */
export function ProfileEditAboutSection({
  form,
  isMentor,
}: Pick<ProfileEditBasicInfoProps, 'form' | 'isMentor'>) {
  return (
    <Section
      id={PROFILE_EDIT_CHAPTER_IDS.about}
      variant="option-a"
      className={CHAPTER_SCROLL_MARGIN}
      title="關於我"
      required={isMentor}
      headerAction={
        <FieldLengthCounter
          control={form.control}
          name="about"
          className={PROFILE_EDIT_COUNTER_CLASSES}
        />
      }
    >
      <TextareaField
        control={form.control}
        name="about"
        rows={7}
        className="min-h-40 rounded-lg px-3.5 py-3"
        placeholder={
          isMentor
            ? '介紹目前工作、能協助的問題與成為 Mentor 的原因。建議 150–300 字。'
            : '介紹自己、目前的方向與希望交流的內容…'
        }
      />
    </Section>
  );
}
