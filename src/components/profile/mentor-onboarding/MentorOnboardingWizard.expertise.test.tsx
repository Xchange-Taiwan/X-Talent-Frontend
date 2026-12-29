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

// Step 3 end to end with the real picker (#1021, #1069): the dialog shared
// with the mentee wizard, the live 「已選 N / 10」 after each label, and required rules.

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

  it('opens the same dialog as the mentee wizard and keeps both counts in sync (#1069)', async () => {
    render(<Harness />);
    const topic = document.getElementById('have_topic') as HTMLElement;
    expect(within(topic).getByText('已選 0 / 10')).toBeInTheDocument();

    fireEvent.click(within(topic).getByRole('button', { name: '新增服務' }));
    const dialog = await screen.findByTestId('category-picker-dialog');
    // Portalled to <body>, so the card's fixed height and overflow never clip it.
    expect(screen.getByTestId('step-form-card')).not.toContainElement(dialog);
    expect(
      within(dialog).getByRole('heading', { name: /選擇服務/ })
    ).toBeInTheDocument();
    expect(within(dialog).getByPlaceholderText('搜尋服務')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: /^服務/ })
    ).toHaveAttribute('aria-expanded', 'true');

    // A search with no match names what is being searched.
    const search = within(dialog).getByPlaceholderText('搜尋服務');
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(
      within(dialog).getByText('找不到符合的服務，請換個關鍵字')
    ).toBeInTheDocument();
    fireEvent.change(search, { target: { value: '' } });

    fireEvent.click(within(dialog).getByRole('checkbox', { name: '履歷健檢' }));
    expect(within(topic).getByText('已選 1 / 10')).toBeInTheDocument();
    expect(within(dialog).getByText('已選 1 / 10')).toBeInTheDocument();
    // The other field is untouched.
    const skill = document.getElementById('have_skill') as HTMLElement;
    expect(within(skill).getByText('已選 0 / 10')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '完成' }));
    await waitFor(() =>
      expect(screen.queryByTestId('category-picker-dialog')).toBeNull()
    );
    // The chip is on the page.
    expect(within(topic).getByText('履歷健檢')).toBeInTheDocument();
  });

  it('stops at 10 items and lets one be removed again', async () => {
    render(<Harness />);
    const skill = document.getElementById('have_skill') as HTMLElement;
    fireEvent.click(within(skill).getByRole('button', { name: '新增技能' }));
    const dialog = await screen.findByTestId('category-picker-dialog');
    for (let i = 0; i < 10; i += 1) {
      fireEvent.click(
        within(dialog).getByRole('checkbox', { name: `技能${i}` })
      );
    }
    expect(within(skill).getByText('已選 10 / 10')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('checkbox', { name: '技能10' })
    ).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('checkbox', { name: '技能3' }));
    expect(within(skill).getByText('已選 9 / 10')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('checkbox', { name: '技能10' })
    ).toBeEnabled();
  });

  it('names what is missing in each field, in a row that is always there, and clears only the fixed one (#1069)', async () => {
    render(<Harness />);
    const topic = document.getElementById('have_topic') as HTMLElement;
    const skill = document.getElementById('have_skill') as HTMLElement;
    // The row takes its height before there is an error, so the buttons below
    // do not move when the message appears.
    const topicError = within(topic).getByTestId('onboarding-picker-error');
    expect(topicError).toBeEmptyDOMElement();
    expect(topicError).toHaveClass('min-h-5', 'mt-0.5', 'mb-1');
    // Same spacing between the two fields as the mentee step 4.
    expect(topic.parentElement).toHaveClass(
      'gap-7',
      'sm:gap-8',
      '[@media(max-height:680px)]:gap-3'
    );

    fireEvent.click(await screen.findByRole('button', { name: '下一步' }));
    await waitFor(() =>
      expect(topicError).toHaveTextContent('請至少選擇一項服務')
    );
    expect(
      within(skill).getByTestId('onboarding-picker-error')
    ).toHaveTextContent('請至少選擇一項技能');
    // One message per field, and no combined one.
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    const addTopic = within(topic).getByRole('button', { name: '新增服務' });
    expect(addTopic).toHaveAttribute('aria-invalid', 'true');
    expect(addTopic).toHaveAccessibleDescription('請至少選擇一項服務');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '服務與專長'
    );

    // Fixing one clears its message only.
    fireEvent.click(addTopic);
    const dialog = await screen.findByTestId('category-picker-dialog');
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '模擬面試' }));
    await waitFor(() => expect(topicError).toBeEmptyDOMElement());
    expect(addTopic).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('請至少選擇一項技能')).toBeInTheDocument();

    // Removing that pick again brings its message back.
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '模擬面試' }));
    await waitFor(() =>
      expect(topicError).toHaveTextContent('請至少選擇一項服務')
    );
    expect(addTopic).toHaveAttribute('aria-invalid', 'true');
  });
});
