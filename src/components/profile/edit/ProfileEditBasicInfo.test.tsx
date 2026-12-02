import { zodResolver } from '@hookform/resolvers/zod';
import { render } from '@testing-library/react';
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
import { ProfileEditBasicInfo } from './ProfileEditBasicInfo';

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
      <form>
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

  it('keeps the 8px gap under the 姓名 title, as in the design', () => {
    const { container } = render(<Harness />);
    const header = container.querySelector('#name > div');
    expect(header).toHaveClass('mb-2');
    expect(header).not.toHaveClass('mb-3');
  });
});
