import { act, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';

import { Section } from '@/components/profile/edit/Section';

import { StepForm, type StepFormController, useNameGreeting } from './StepForm';

const steps = [
  { id: 'a', title: '身分資料' },
  { id: 'b', title: '工作經驗' },
];

interface Values {
  name: string;
}

let formRef: UseFormReturn<Values> | null = null;

function Harness({
  controller,
}: {
  controller: Partial<StepFormController> & {
    stepper: StepFormController['stepper'];
  };
}) {
  const form = useForm<Values>({ defaultValues: { name: 'Jack' } });
  formRef = form;
  const greeting = useNameGreeting(form.control, 'name');
  return (
    <StepForm
      form={form}
      steps={steps}
      greeting={greeting}
      isSubmitting={false}
      controller={{
        handleNext: vi.fn().mockResolvedValue(undefined),
        handlePrev: vi.fn(),
        isFinalizing: false,
        canGoBack: true,
        ...controller,
      }}
    >
      <input aria-label="name" {...form.register('name')} />
      <Section variant="option-a" title={steps[1].title} id="work">
        <p>content</p>
      </Section>
    </StepForm>
  );
}

describe('StepForm', () => {
  it('routes Enter (form submit) to handleNext through a hidden submit button', () => {
    const handleNext = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <Harness
        controller={{
          handleNext,
          stepper: { currentIndex: 0, currentStep: steps[0] },
        }}
      />
    );
    const submit = container.querySelector('button[type="submit"]');
    expect(submit).toHaveAttribute('aria-hidden', 'true');
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(handleNext).toHaveBeenCalledTimes(1);
  });

  it('stacks sections and hides a section title that repeats the step heading', () => {
    const { container } = render(
      <Harness
        controller={{ stepper: { currentIndex: 1, currentStep: steps[1] } }}
      />
    );
    const section = container.querySelector('#work');
    expect(section).toHaveAttribute('data-layout', 'stacked');
    // The step heading shows 「工作經驗」; the section does not repeat it.
    // (The progress bar also names the step, outside the section.)
    expect(
      screen.getByRole('heading', { level: 2, name: '工作經驗' })
    ).toBeInTheDocument();
    expect(within(section as HTMLElement).queryByText('工作經驗')).toBeNull();
  });

  it('shows the greeting from step 2 only, and hides 上一步 when it cannot go back', () => {
    const { rerender } = render(
      <Harness
        controller={{
          canGoBack: false,
          stepper: { currentIndex: 0, currentStep: steps[0] },
        }}
      />
    );
    expect(screen.queryByText('Hi Jack')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '上一步' })
    ).not.toBeInTheDocument();

    rerender(
      <Harness
        controller={{ stepper: { currentIndex: 1, currentStep: steps[1] } }}
      />
    );
    expect(screen.getByText('Hi Jack')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '上一步' })).toBeInTheDocument();

    act(() => {
      formRef?.setValue('name', '   ');
    });
    expect(screen.queryByText(/^Hi/)).not.toBeInTheDocument();
  });
});
