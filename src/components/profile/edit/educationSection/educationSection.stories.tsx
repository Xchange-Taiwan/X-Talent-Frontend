import type { Meta, StoryObj } from '@storybook/nextjs';
import React, { useEffect } from 'react';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import type { ProfileFormContext } from '@/hooks/user/profile/useProfileEditorSession';
import {
  createProfileFormSchema,
  defaultValues,
  ProfileFormValues,
} from '@/schemas/profileSchema';

import { ProfileStoryWrapper } from '../ProfileStoryWrapper';
import { EducationSection } from './educationSection';

const meta: Meta<typeof EducationSection> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/EducationSection',
  component: EducationSection,
  tags: ['autodocs'],
  args: {
    isMentor: false,
  },
};

export default meta;

type Story = StoryObj<typeof EducationSection>;

function EducationSectionBody({
  form,
  isMentor,
  triggerOnMount = false,
}: {
  form: ProfileFormContext;
  isMentor: boolean;
  triggerOnMount?: boolean;
}) {
  useEffect(() => {
    if (triggerOnMount) {
      void form.trigger('educations');
    }
  }, [form, triggerOnMount]);

  return <EducationSection form={form} isMentor={isMentor} />;
}

const SectionWithForm = (props: {
  isMentor: boolean;
  initialEducations?: ProfileFormValues['educations'];
  triggerOnMount?: boolean;
}) => {
  const schema = createProfileFormSchema(props.isMentor);

  return (
    <ProfileStoryWrapper
      schema={schema}
      defaultValues={{
        ...defaultValues,
        is_mentor: props.isMentor,
        educations: props.initialEducations ?? [],
      }}
    >
      {(form) => (
        <EducationSectionBody
          form={form}
          isMentor={props.isMentor}
          triggerOnMount={props.triggerOnMount}
        />
      )}
    </ProfileStoryWrapper>
  );
};

export const Empty: Story = {
  render: (args) => (
    <SectionWithForm isMentor={args.isMentor} initialEducations={[]} />
  ),
};

/**
 * 剛新增的空白教育經歷：「學校名稱」combobox 跟其他下拉一致（手機 48px／16px 字、
 * 桌機 44px、padding 12、向下箭頭），placeholder 都是 text-tertiary 灰（#1010）。
 */
export const NewEntryPlaceholders: Story = {
  args: {
    isMentor: false,
  },
  render: (args) => (
    <SectionWithForm
      isMentor={args.isMentor}
      initialEducations={[
        {
          id: -1,
          subject: '',
          school: '',
          education_period_start: '',
          education_period_end: 'now',
        },
      ]}
    />
  ),
};

export const Filled: Story = {
  args: {
    isMentor: true,
  },
  render: (args) => (
    <SectionWithForm
      isMentor={args.isMentor}
      initialEducations={[
        {
          id: 1,
          subject: '資訊工程學系 (Computer Science & Engineering)',
          school: '國立臺灣大學',
          education_period_start: '2019',
          education_period_end: '2023',
        },
      ]}
    />
  ),
};

export const MultipleEntries: Story = {
  args: {
    isMentor: true,
  },
  render: (args) => (
    <SectionWithForm
      isMentor={args.isMentor}
      initialEducations={[
        {
          id: 1,
          subject:
            '網際網路與多媒體研究所 (Institute of Networking and Multimedia)',
          school: '國立臺灣大學',
          education_period_start: '2023',
          education_period_end: 'now',
        },
        {
          id: 2,
          subject: '資訊工程學系 (Computer Science & Engineering)',
          school: '國立臺灣大學',
          education_period_start: '2019',
          education_period_end: '2023',
        },
      ]}
    />
  ),
};

export const InvalidPeriod: Story = {
  name: '起訖年份順序錯誤狀態',
  args: {
    isMentor: true,
  },
  render: (args) => (
    <SectionWithForm
      isMentor={args.isMentor}
      triggerOnMount
      initialEducations={[
        {
          id: 1,
          subject: '資訊工程學系 (Computer Science & Engineering)',
          school: '國立臺灣大學',
          education_period_start: '2025',
          education_period_end: '2021',
        },
      ]}
    />
  ),
};

export const MissingRequiredFields: Story = {
  name: '必填未填錯誤狀態（學校下拉紅框，#1005）',
  args: {
    isMentor: true,
  },
  render: (args) => (
    <SectionWithForm
      isMentor={args.isMentor}
      triggerOnMount
      initialEducations={[
        {
          id: 1,
          subject: '',
          school: '',
          education_period_start: '',
          education_period_end: '',
        },
      ]}
    />
  ),
};

export const StackedEmptyInWizard: Story = {
  name: '多步驟精靈內：尚無教育經歷（全寬虛線新增鈕，#992）',
  render: () => (
    <ProfileStoryWrapper
      schema={createProfileFormSchema(true, true)}
      defaultValues={{ ...defaultValues, is_mentor: true, educations: [] }}
    >
      {(form) => (
        <SectionLayoutProvider
          value={{ stacked: true, hiddenTitles: ['教育經歷'] }}
        >
          <EducationSection form={form} isMentor />
        </SectionLayoutProvider>
      )}
    </ProfileStoryWrapper>
  ),
};
