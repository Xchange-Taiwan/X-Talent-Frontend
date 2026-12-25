import { zodResolver } from '@hookform/resolvers/zod';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/analytics', () => ({
  trackButtonClick: vi.fn(),
  trackEvent: vi.fn(),
  trackFormValidationFailed: vi.fn(),
}));

import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';

import { MentorOnboardingWizard } from './MentorOnboardingWizard';

// Step 3 end to end with the real picker (#1021): the prototype's anchored
// dropdown, the live 「已選 N / 10」 after each label, and required rules.

const TOPICS: Category[] = [
  {
    key: 'service',
    label: '服務',
    options: [
      { value: 'resume_review', label: '履歷健檢' },
      { value: 'mock_interview', label: '模擬面試' },
    ],
  },
];
const SKILLS: Category[] = [
  {
    key: 'skill',
    label: '技能',
    options: Array.from({ length: 12 }, (_, i) => ({
      value: `skill_${i}`,
      label: `技能${i}`,
    })),
  },
];

function Harness({ values }: { values?: Partial<ProfileFormValues> }) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true, true)),
    defaultValues: {
      ...defaultValues,
      is_mentor: true,
      name: 'Jack',
      ...values,
    },
  });
  return (
    <MentorOnboardingWizard
      form={form}
      locationOptions={[]}
      locations={[]}
      industries={[]}
      haveTopicCategories={TOPICS}
      haveSkillCategories={SKILLS}
      isSaving={false}
      onAvatarFileChange={vi.fn()}
      onSubmit={vi.fn()}
      onExit={vi.fn()}
      initialStepIndex={2}
    />
  );
}

describe('MentorOnboardingWizard 服務與專長 with the real picker (#1021)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('opens an anchored dropdown (not a modal dialog) and keeps the count after the label in sync', async () => {
    render(<Harness />);
    const topic = document.getElementById('have_topic') as HTMLElement;
    expect(within(topic).getByText('已選 0 / 10')).toBeInTheDocument();

    fireEvent.click(within(topic).getByRole('button', { name: '新增服務' }));
    const popover = await screen.findByTestId('onboarding-picker-popover');
    // Portalled to <body>, so the card's fixed height and overflow never clip it.
    expect(screen.getByTestId('step-form-card')).not.toContainElement(popover);
    expect(screen.queryByTestId('category-picker-dialog')).toBeNull();
    expect(
      within(popover).getByRole('button', { name: /服務/ })
    ).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(popover).getByText('已選 0 項，最多 10 項')
    ).toBeInTheDocument();

    fireEvent.click(
      within(popover).getByRole('checkbox', { name: '履歷健檢' })
    );
    expect(within(topic).getByText('已選 1 / 10')).toBeInTheDocument();
    expect(
      within(popover).getByText('已選 1 項，最多 10 項')
    ).toBeInTheDocument();
    // The chip is on the page and the other field is untouched.
    expect(within(topic).getByText('履歷健檢')).toBeInTheDocument();
    const skill = document.getElementById('have_skill') as HTMLElement;
    expect(within(skill).getByText('已選 0 / 10')).toBeInTheDocument();
  });

  it('stops at 10 items and lets one be removed with its chip ×', async () => {
    render(<Harness />);
    const skill = document.getElementById('have_skill') as HTMLElement;
    fireEvent.click(within(skill).getByRole('button', { name: '新增技能' }));
    const popover = await screen.findByTestId('onboarding-picker-popover');
    for (let i = 0; i < 10; i += 1) {
      fireEvent.click(
        within(popover).getByRole('checkbox', { name: `技能${i}` })
      );
    }
    expect(within(skill).getByText('已選 10 / 10')).toBeInTheDocument();
    expect(
      within(popover).getByText('已選 10 項，最多 10 項；請先移除其他項目。')
    ).toBeInTheDocument();
    expect(
      within(popover).getByRole('checkbox', { name: '技能10' })
    ).toBeDisabled();

    fireEvent.click(within(popover).getByRole('checkbox', { name: '技能3' }));
    expect(within(skill).getByText('已選 9 / 10')).toBeInTheDocument();
    expect(
      within(popover).getByRole('checkbox', { name: '技能10' })
    ).toBeEnabled();
  });

  it('keeps both fields required: next with nothing picked shows the existing messages and stays on the step', async () => {
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請至少選擇一個主題')).toBeInTheDocument();
    expect(screen.getByText('請至少選擇一個技能')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '服務與專長'
    );
    // Fixing one clears its message.
    const topic = document.getElementById('have_topic') as HTMLElement;
    fireEvent.click(within(topic).getByRole('button', { name: '新增服務' }));
    const popover = await screen.findByTestId('onboarding-picker-popover');
    fireEvent.click(
      within(popover).getByRole('checkbox', { name: '模擬面試' })
    );
    await waitFor(() =>
      expect(screen.queryByText('請至少選擇一個主題')).toBeNull()
    );
    expect(screen.getByText('請至少選擇一個技能')).toBeInTheDocument();
  });
});
