import type { Meta, StoryObj } from '@storybook/nextjs';
import { useForm } from 'react-hook-form';

import { TextField } from '@/components/profile/edit/Fields';
import { Section } from '@/components/profile/edit/Section';
import { useStepFormController } from '@/hooks/useStepFormController';

import { StepForm, useNameGreeting } from './StepForm';

const meta: Meta<typeof StepForm> = {
  title: '基礎元件/表單/StepForm',
  component: StepForm,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof StepForm>;

const steps = [
  { id: 'name', title: '個人資料', fields: ['name'] as const },
  { id: 'city', title: '職涯背景', fields: ['city'] as const },
];

function Demo() {
  const form = useForm<{ name: string; city: string }>({
    defaultValues: { name: '', city: '' },
  });
  const controller = useStepFormController({
    form,
    steps,
    isSaving: false,
    onSubmit: () => console.log('submit', form.getValues()),
  });
  const greeting = useNameGreeting(form.control, 'name');
  const { currentStep } = controller.stepper;
  return (
    <div className="bg-background-bottom min-h-screen">
      <StepForm
        form={form}
        controller={controller}
        steps={steps}
        eyebrow="歡迎加入 X-Talent"
        greeting={greeting}
        isSubmitting={false}
      >
        {currentStep.id === 'name' ? (
          <Section
            id="name"
            variant="inline"
            title="姓名"
            required
            requiredPosition="suffix"
          >
            <TextField
              control={form.control}
              name="name"
              placeholder="請輸入姓名"
            />
          </Section>
        ) : (
          <Section id="city" variant="inline" title="城市">
            <TextField
              control={form.control}
              name="city"
              placeholder="請輸入城市"
            />
          </Section>
        )}
      </StepForm>
    </div>
  );
}

export const TwoSteps: Story = {
  name: '兩步驟示範（按 Enter 亦可前進）',
  render: () => <Demo />,
};
