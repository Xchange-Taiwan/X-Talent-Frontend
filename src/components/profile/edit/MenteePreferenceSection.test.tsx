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
import { describe, expect, it, vi } from 'vitest';

import { SectionLayoutProvider } from '@/components/form-layout/sectionLayout';
import type { Category } from '@/components/ui/category-multi-select';
import { Form } from '@/components/ui/form';
import {
  createProfileFormSchema,
  defaultValues,
  MENTEE_MAX_WANT_POSITIONS,
  MENTEE_MAX_WANT_TAGS,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import { MenteePreferenceSection } from './MenteePreferenceSection';

const POS_CATEGORIES: Category[] = [
  {
    key: 'software_dev',
    label: '軟體開發',
    options: [
      { value: 'frontend_engineer', label: '前端工程師' },
      { value: 'backend_engineer', label: '後端工程師' },
    ],
  },
];

const SKILL_CATEGORIES: Category[] = [
  {
    key: 'software_dev',
    label: '軟體開發',
    options: [
      { value: 'react', label: 'React' },
      { value: 'go', label: 'Go' },
    ],
  },
];

const TOPIC_CATEGORIES: Category[] = [
  {
    key: 'career',
    label: '職涯發展',
    options: [
      { value: 'portfolio_guidance', label: '履歷健檢' },
      { value: 'interview_skills', label: '模擬面試' },
    ],
  },
];

function Harness({
  initialPositions = ['frontend_engineer'],
  initialSkills = ['react'],
  initialTopics = ['portfolio_guidance'],
  part,
  required,
  requirePreferences,
  onValid = () => undefined,
  onInvalid = () => undefined,
}: {
  initialPositions?: string[];
  initialSkills?: string[];
  initialTopics?: string[];
  part?: 'all' | 'positions' | 'preferences';
  required?: boolean;
  requirePreferences?: boolean;
  onValid?: () => void;
  onInvalid?: () => void;
}) {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(false)),
    defaultValues: {
      ...defaultValues,
      name: '陳小華',
      location: 'TWN',
      years_of_experience: 'ONE_TO_THREE',
      want_position: initialPositions,
      want_skill: initialSkills,
      want_topic: initialTopics,
    },
  });

  const watchedPos = form.watch('want_position');
  const watchedSkill = form.watch('want_skill');
  const watchedTopic = form.watch('want_topic');

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onValid, onInvalid)}>
        <MenteePreferenceSection
          form={form}
          wantPositionCategories={POS_CATEGORIES}
          wantSkillCategories={SKILL_CATEGORIES}
          wantTopicCategories={TOPIC_CATEGORIES}
          part={part}
          required={required}
          requirePreferences={requirePreferences}
        />
        <output data-testid="flat-positions">{watchedPos.join(',')}</output>
        <output data-testid="flat-skills">{watchedSkill.join(',')}</output>
        <output data-testid="flat-topics">{watchedTopic.join(',')}</output>
        <button type="submit">送出驗證</button>
      </form>
    </Form>
  );
}

/** Opens a picker once and toggles each option in order. */
function pick(addLabel: string, groupLabel: RegExp, ...options: string[]) {
  fireEvent.click(screen.getByRole('button', { name: addLabel }));
  fireEvent.click(screen.getByRole('button', { name: groupLabel }));
  for (const option of options) {
    fireEvent.click(screen.getAllByText(option).at(-1)!);
  }
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: 'Escape',
  });
}

const positionsSection = () => screen.getByTestId('mentee-section-preferences');

describe('MenteePreferenceSection (#1000: skills and topics not bound to positions)', () => {
  it('lets the learner pick several positions (up to 10) without per-position tabs', () => {
    render(<Harness />);

    expect(
      within(positionsSection()).getByText('已選 1 / 10')
    ).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    pick('新增職位', /軟體開發/, '後端工程師');

    expect(screen.getByTestId('flat-positions')).toHaveTextContent(
      'frontend_engineer,backend_engineer'
    );
    expect(
      within(positionsSection()).getByText('已選 2 / 10')
    ).toBeInTheDocument();
  });

  it('keeps skills and topics when positions change, since they are independent lists', () => {
    render(<Harness />);

    // add 後端工程師 and deselect 前端工程師
    pick('新增職位', /軟體開發/, '後端工程師', '前端工程師');

    expect(screen.getByTestId('flat-positions')).toHaveTextContent(
      'backend_engineer'
    );
    expect(screen.getByTestId('flat-skills')).toHaveTextContent('react');
    expect(screen.getByTestId('flat-topics')).toHaveTextContent(
      'portfolio_guidance'
    );
  });

  it('shows skill and topic pickers even before any position is chosen', () => {
    render(
      <Harness initialPositions={[]} initialSkills={[]} initialTopics={[]} />
    );

    pick('新增技能', /軟體開發/, 'Go');
    pick('新增主題', /職涯發展/, '模擬面試');

    expect(screen.getByTestId('flat-skills')).toHaveTextContent('go');
    expect(screen.getByTestId('flat-topics')).toHaveTextContent(
      'interview_skills'
    );
    expect(
      within(screen.getByTestId('mentee-preference-panel')).getAllByText(
        '已選 1 / 10'
      )
    ).toHaveLength(2);
    expect(
      within(positionsSection()).getByText('已選 0 / 10')
    ).toBeInTheDocument();
  });

  it('no longer requires a skill or topic just because a position is selected', async () => {
    const onValid = vi.fn();
    const onInvalid = vi.fn();
    render(
      <Harness
        initialSkills={[]}
        initialTopics={[]}
        onValid={onValid}
        onInvalid={onInvalid}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '送出驗證' }));

    await waitFor(() => expect(onValid).toHaveBeenCalledTimes(1));
    expect(onInvalid).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('renders only the requested part for the multi-step onboarding', () => {
    const { unmount } = render(<Harness part="positions" />);
    expect(screen.getByRole('button', { name: '新增職位' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '新增技能' })
    ).not.toBeInTheDocument();
    unmount();

    render(<Harness part="preferences" />);
    expect(
      screen.queryByRole('button', { name: '新增職位' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增技能' })).toBeVisible();
    expect(screen.getByRole('button', { name: '新增主題' })).toBeVisible();
  });
});

describe('MenteePreferenceSection editor layout (#1007)', () => {
  it('uses the editor chip / count / label-column metrics on the profile editor', () => {
    const { container } = render(<Harness />);

    const chip = screen.getByText('前端工程師').closest('li');
    expect(chip).toHaveClass('min-h-10', 'font-normal');
    // Counts stay on all three pickers (pending Bonny), each on its own row.
    for (const count of screen.getAllByText('已選 1 / 10')) {
      expect(count).toHaveClass('text-right', 'text-text-secondary');
    }

    for (const id of ['want_skill', 'want_topic']) {
      const row = container.querySelector(`#${id}`);
      expect(row).toHaveClass('lg:gap-7');
      expect(row?.firstElementChild).toHaveClass('lg:w-[164px]');
      expect(row?.querySelector('p')).toHaveClass('font-semibold');
    }
  });

  it('shows 「已選 N / 10」 right-aligned under each of 職位 / 技能 / 主題, counted separately (#1009 Q11)', () => {
    const { container } = render(
      <Harness
        initialPositions={['frontend_engineer', 'backend_engineer']}
        initialSkills={['react']}
        initialTopics={[]}
      />
    );

    const fieldCount = (root: Element, text: string) => {
      const count = within(root as HTMLElement).getByText(text);
      // Under the field: the last line of the picker, right-aligned.
      expect(count).toHaveClass('text-right', 'text-text-secondary');
      expect(
        count.compareDocumentPosition(
          within(root as HTMLElement)
            .getAllByRole('button')
            .at(-1)!
        )
      ).toBe(Node.DOCUMENT_POSITION_PRECEDING);
      return count;
    };

    fieldCount(positionsSection(), `已選 2 / ${MENTEE_MAX_WANT_POSITIONS}`);
    fieldCount(
      container.querySelector('#want_skill')!,
      `已選 1 / ${MENTEE_MAX_WANT_TAGS}`
    );
    fieldCount(
      container.querySelector('#want_topic')!,
      `已選 0 / ${MENTEE_MAX_WANT_TAGS}`
    );

    // Picking a skill moves only the skill count.
    pick('新增技能', /軟體開發/, 'Go');
    expect(
      within(container.querySelector<HTMLElement>('#want_skill')!).getByText(
        '已選 2 / 10'
      )
    ).toBeInTheDocument();
    expect(
      within(container.querySelector<HTMLElement>('#want_topic')!).getByText(
        '已選 0 / 10'
      )
    ).toBeInTheDocument();
    expect(
      within(positionsSection()).getByText('已選 2 / 10')
    ).toBeInTheDocument();
  });

  it('marks only the required lists with a red * in the profile editor (#1009 Q12)', () => {
    const { container } = render(
      <Harness required requirePreferences={false} />
    );
    const star = (root: Element | null) =>
      root?.querySelector('.text-status-error-default');

    // Positions are required on the editor (until dual-track v2).
    expect(star(positionsSection())).toHaveTextContent('*');
    // Skills and topics can be left empty, so no *.
    expect(star(container.querySelector('#want_skill'))).toBeNull();
    expect(star(container.querySelector('#want_topic'))).toBeNull();
  });

  it('keeps the * on skills and topics where they are required (wizard)', () => {
    const { container } = render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <Harness required />
      </SectionLayoutProvider>
    );
    for (const id of ['want_skill', 'want_topic']) {
      expect(
        container
          .querySelector(`#${id}`)
          ?.querySelector('.text-status-error-default')
      ).toHaveTextContent('*');
    }
  });

  it('renders 技能 / 主題 as option-a Sections, like 職位: no border on the editor, a stacked Section in a wizard (#1007)', () => {
    const { container, unmount } = render(<Harness />);
    for (const id of ['want_skill', 'want_topic']) {
      const row = container.querySelector(`#${id}`)!;
      // Same row markup as the 職位 Section (option-a, no top border).
      expect(row.className).toBe(
        positionsSection().className.replace(
          / ?border-background-border border-t pt-8/,
          ''
        )
      );
      expect(row).not.toHaveClass('border-t');
      expect(row.lastElementChild).toHaveClass('min-w-0', 'flex-1');
      expect(row.lastElementChild?.firstElementChild).toHaveClass('space-y-2');
    }
    unmount();

    const stacked = render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <Harness />
      </SectionLayoutProvider>
    );
    for (const id of ['want_skill', 'want_topic']) {
      const row = stacked.container.querySelector(`#${id}`)!;
      expect(row).toHaveAttribute('data-layout', 'stacked');
      expect(row).toHaveClass('flex', 'flex-col', 'gap-3', 'sm:gap-4');
      expect(row.querySelector('p')).toHaveClass(
        'text-text-primary',
        'text-sm',
        'font-bold'
      );
    }
  });

  // Round-7 review: 職位 counter -> 技能 title was 28px (outer space-y-7) but
  // 技能 counter -> 主題 title only 24px (inner space-y-6). The editor keeps
  // 28px between all three pickers; the popover pickers in the stacked layout
  // keep 24px. Mentee step 4 has its own spacing (#1069).
  it('spaces all three pickers equally (28px) on the editor and keeps 24px in the stacked layout', () => {
    const { unmount } = render(<Harness />);
    expect(positionsSection().parentElement).toHaveClass('space-y-7');
    const panel = screen.getByTestId('mentee-preference-panel');
    expect(panel).toHaveClass('space-y-7');
    expect(panel).not.toHaveClass('space-y-6');
    unmount();

    render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <Harness part="preferences" />
      </SectionLayoutProvider>
    );
    const wizardPanel = screen.getByTestId('mentee-preference-panel');
    expect(wizardPanel).toHaveClass('space-y-6');
    expect(wizardPanel).not.toHaveClass('space-y-7');
  });

  it('keeps the wizard picker look inside a multi-step page', () => {
    render(
      <SectionLayoutProvider value={{ stacked: true }}>
        <Harness />
      </SectionLayoutProvider>
    );
    const chip = screen.getByText('前端工程師').closest('li');
    expect(chip).toHaveClass('min-h-[38px]', 'font-medium');
  });
});
