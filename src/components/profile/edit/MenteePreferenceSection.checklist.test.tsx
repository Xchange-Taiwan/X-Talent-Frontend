import { zodResolver } from '@hookform/resolvers/zod';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { Form } from '@/components/ui/form';
import {
  createProfileFormSchema,
  defaultValues,
  MENTEE_MAX_WANT_POSITIONS,
  type ProfileFormInput,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import { fullPositionCategories } from '@/test/fixtures/positionCategories';

import { MenteePreferenceSection } from './MenteePreferenceSection';

const allPositions = fullPositionCategories.flatMap((c) => c.options);

function Harness({
  initialPositions,
  positionPicker,
  positionListClassName,
}: {
  initialPositions: string[];
  positionPicker?: 'popover' | 'checklist';
  positionListClassName?: string;
}) {
  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(false)),
    defaultValues: {
      ...defaultValues,
      name: '陳小華',
      want_position: initialPositions,
    },
  });
  const watched = form.watch('want_position');
  return (
    <Form {...form}>
      <MenteePreferenceSection
        form={form}
        wantPositionCategories={fullPositionCategories}
        wantSkillCategories={[]}
        wantTopicCategories={[]}
        part="positions"
        required
        positionPicker={positionPicker}
        positionListClassName={positionListClassName}
      />
      <output data-testid="positions">{watched.join(',')}</output>
    </Form>
  );
}

const box = (label: string) => screen.getByRole('checkbox', { name: label });
const checkedCount = () =>
  screen.getAllByRole('checkbox', { checked: true }).length;

describe('MenteePreferenceSection positionPicker="checklist" (#1014)', () => {
  it(`locks the other positions at ${MENTEE_MAX_WANT_POSITIONS}, keeps checked ones removable, and unlocks after one is removed`, () => {
    const ten = allPositions.slice(0, MENTEE_MAX_WANT_POSITIONS);
    const eleventh = allPositions[MENTEE_MAX_WANT_POSITIONS];
    render(
      <Harness
        initialPositions={ten.map((o) => o.value)}
        positionPicker="checklist"
      />
    );

    expect(checkedCount()).toBe(10);
    expect(box(eleventh.label)).toBeDisabled();
    expect(box(ten[0].label)).toBeEnabled();

    fireEvent.click(box(eleventh.label));
    expect(
      screen.getByTestId('positions').textContent?.split(',')
    ).toHaveLength(10);

    fireEvent.click(box(ten[0].label));
    expect(checkedCount()).toBe(9);
    expect(box(eleventh.label)).toBeEnabled();

    fireEvent.click(box(eleventh.label));
    expect(checkedCount()).toBe(10);
    expect(screen.getByTestId('positions').textContent).toContain(
      eleventh.value
    );
  });

  it('counts a saved value that is no longer in the catalog toward the limit and keeps it', () => {
    const nine = allPositions.slice(0, 9).map((o) => o.value);
    render(
      <Harness
        initialPositions={[...nine, 'retired_position']}
        positionPicker="checklist"
      />
    );
    // 9 checkboxes are checked; the retired value fills the 10th slot.
    expect(checkedCount()).toBe(9);
    expect(box(allPositions[9].label)).toBeDisabled();

    fireEvent.click(box(allPositions[0].label));
    expect(screen.getByTestId('positions').textContent).toContain(
      'retired_position'
    );
    expect(box(allPositions[9].label)).toBeEnabled();
  });

  it('passes the caller-owned height cap to the list and adds none of its own', () => {
    const { unmount } = render(
      <Harness
        initialPositions={[]}
        positionPicker="checklist"
        positionListClassName="max-h-[123px]"
      />
    );
    const list = screen.getByTestId('inline-category-checklist');
    expect(list).toHaveClass('max-h-[123px]', 'overflow-y-auto');
    unmount();

    render(<Harness initialPositions={[]} positionPicker="checklist" />);
    expect(
      screen.getByTestId('inline-category-checklist').className
    ).not.toMatch(/max-h-/);
  });

  it('draws no title or count of its own: the step heading carries them (#1021)', () => {
    render(<Harness initialPositions={[]} positionPicker="checklist" />);
    expect(screen.queryByText('有興趣多了解的職位')).not.toBeInTheDocument();
    expect(screen.queryByText(/已選/)).not.toBeInTheDocument();
    // The group keeps its id so 下一步 can focus it and report a missing pick.
    expect(screen.getByTestId('mentee-section-preferences')).toHaveAttribute(
      'id',
      'want_position'
    );
  });

  it('keeps the 新增職位 popover when positionPicker is not set (profile editor)', () => {
    render(<Harness initialPositions={[]} />);
    expect(
      screen.getByRole('button', { name: '新增職位' })
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('inline-category-checklist')
    ).not.toBeInTheDocument();
  });
});
