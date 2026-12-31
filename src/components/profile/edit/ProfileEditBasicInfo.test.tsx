import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { useSession } from 'next-auth/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Form } from '@/components/ui/form';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { PROFILE_EDIT_FIELD_HEADER_CLASSES } from './editorLayout';
import {
  ProfileEditAboutSection,
  ProfileEditBasicInfo,
} from './ProfileEditBasicInfo';

vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
}));

function Harness() {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(false)),
    defaultValues: { ...defaultValues, is_mentor: false, name: '陳小華' },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(() => undefined)}>
        <ProfileEditBasicInfo
          form={form}
          isMentor={false}
          userName="陳小華"
          locationOptions={[{ value: 'TWN', label: '臺灣' }]}
          industries={[
            { subject: '設計及創意相關業', subject_group: 'DESIGN' },
          ]}
        />
      </form>
    </Form>
  );
}

function AboutHarness() {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(false)),
    defaultValues: { ...defaultValues, is_mentor: false },
  });
  return (
    <Form {...form}>
      <form>
        <ProfileEditAboutSection form={form} isMentor={false} />
      </form>
    </Form>
  );
}

describe('ProfileEditAboutSection textarea (#1010)', () => {
  it('uses the shared 16px radius / #76808F border, keeping the 160px, 12/14 padding', () => {
    const { container } = render(<AboutHarness />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toHaveClass(
      'rounded-2xl',
      'border-text-tertiary',
      'min-h-40',
      'px-3.5',
      'py-3'
    );
    expect(textarea).not.toHaveClass('rounded-lg');
  });
});

describe('ProfileEditBasicInfo field spacing (#1007)', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: 'unauthenticated',
      update: vi.fn(),
    } as unknown as ReturnType<typeof useSession>);
  });

  it('keeps 12px / 16px from the 地區、經驗、產業 titles to their selects (Design Hub .xt-field-heading)', () => {
    const { container } = render(<Harness />);
    expect(PROFILE_EDIT_FIELD_HEADER_CLASSES).toBe('mb-3 sm:mb-4');
    for (const id of ['location', 'years_of_experience', 'industry']) {
      const header = container.querySelector(`#${id} > div`);
      expect(header, id).toHaveClass('mb-3', 'sm:mb-4');
      expect(header, id).not.toHaveClass('mb-2');
    }
  });

  it('marks 地區 and 工作年資 as required for mentees and shows each message under its field (#828)', async () => {
    const { container } = render(<Harness />);
    const titleOf = (id: string) => container.querySelector(`#${id} > div > p`);
    expect(titleOf('location')).toHaveTextContent('* 地區');
    expect(titleOf('years_of_experience')).toHaveTextContent('* 工作年資');
    expect(titleOf('industry')).not.toHaveTextContent('*');

    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() =>
      expect(container.querySelector('#location')).toHaveTextContent(
        '請選擇地區'
      )
    );
    expect(container.querySelector('#years_of_experience')).toHaveTextContent(
      '請選擇工作年資'
    );
    expect(container.querySelector('#industry')).not.toHaveTextContent(
      '請選擇產業'
    );
  });

  it('shows the empty 經驗 / 產業 selects with a grey placeholder (#1010)', () => {
    const { container } = render(<Harness />);
    for (const id of ['years_of_experience', 'industry']) {
      const trigger = container.querySelector(`#${id} [role="combobox"]`);
      expect(trigger, id).toHaveAttribute('data-placeholder');
      expect(trigger, id).toHaveClass('data-[placeholder]:text-text-tertiary');
    }
  });

  it('keeps the 姓名 input auto-height / 20px on desktop over the shared md: defaults (#1010)', () => {
    const { container } = render(<Harness />);
    const input = container.querySelector('#name input');
    // Its own height (min 48 / 52px) and 20px text; the shared Input's
    // md:h-11 / md:text-sm must not survive on desktop.
    expect(input).toHaveClass('h-auto', 'md:h-auto', 'md:text-xl');
    expect(input).not.toHaveClass('md:h-11');
    expect(input).not.toHaveClass('md:text-sm');
    // Design Hub v25 name field: #1D1F25 (text-primary), not the shared #474D57.
    expect(input).toHaveClass('text-text-primary');
    expect(input).not.toHaveClass('text-text-secondary');
  });

  it('keeps the 8px gap under the 姓名 title, as in the design', () => {
    const { container } = render(<Harness />);
    const header = container.querySelector('#name > div');
    expect(header).toHaveClass('mb-2');
    expect(header).not.toHaveClass('mb-3');
  });
});
