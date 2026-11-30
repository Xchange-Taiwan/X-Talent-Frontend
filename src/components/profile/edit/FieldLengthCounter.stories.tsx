import type { Meta, StoryObj } from '@storybook/nextjs';

import {
  createProfileFormSchema,
  defaultValues,
} from '@/schemas/profileSchema';

import { FieldLengthCounter } from './FieldLengthCounter';
import { TextareaField, TextField } from './Fields';
import { ProfileStoryWrapper } from './ProfileStoryWrapper';

const meta: Meta<typeof FieldLengthCounter> = {
  title: '業務模組元件/個人檔案(Profile)/Edit/FieldLengthCounter',
  component: FieldLengthCounter,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof FieldLengthCounter>;

export const NameWithMax: Story = {
  name: '姓名（len/20）',
  render: () => (
    <ProfileStoryWrapper
      schema={createProfileFormSchema(false)}
      defaultValues={{ ...defaultValues, name: '陳大明' }}
    >
      {(form) => (
        <div className="space-y-2">
          <div className="flex justify-end">
            <FieldLengthCounter control={form.control} name="name" max={20} />
          </div>
          <TextField control={form.control} name="name" maxLength={20} />
        </div>
      )}
    </ProfileStoryWrapper>
  ),
};

export const AboutWithoutMax: Story = {
  name: '關於我（len 字）',
  render: () => (
    <ProfileStoryWrapper
      schema={createProfileFormSchema(false)}
      defaultValues={{ ...defaultValues, about: '十年前端經驗。' }}
    >
      {(form) => (
        <div className="space-y-2">
          <TextareaField control={form.control} name="about" rows={4} />
          <div className="flex justify-end">
            <FieldLengthCounter control={form.control} name="about" />
          </div>
        </div>
      )}
    </ProfileStoryWrapper>
  ),
};
