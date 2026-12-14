import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { useForm } from 'react-hook-form';

import {
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import {
  createProfileFormSchema,
  defaultValues,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';

import { MentorOnboardingWizard } from './MentorOnboardingWizard';

const meta: Meta<typeof MentorOnboardingWizard> = {
  title: '業務模組元件/個人檔案(Profile)/MentorOnboardingWizard',
  component: MentorOnboardingWizard,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof MentorOnboardingWizard>;

const industries = [
  { subject: '軟體及網路相關業', subject_group: 'software' },
  { subject: '設計及創意相關業', subject_group: 'design' },
];
const locations = [
  { value: 'TWN', text: '臺灣' },
  { value: 'CAN', text: '加拿大' },
];
const haveTopicCategories: Category[] = [
  {
    key: 'career',
    label: '職涯發展',
    options: [
      { value: 'resume_review', label: '履歷健檢' },
      { value: 'mock_interview', label: '模擬面試' },
      { value: 'career_planning', label: '職涯規劃' },
    ],
  },
];
const haveSkillCategories: Category[] = [
  {
    key: 'frontend',
    label: '前端',
    options: [
      { value: 'react', label: 'React' },
      { value: 'typescript', label: 'TypeScript' },
    ],
  },
];

const filledValues: Partial<ProfileFormValues> = {
  name: 'Jack',
  avatar: 'https://i.pravatar.cc/240?img=12',
  agreed_guidelines: true,
  location: 'TWN',
  years_of_experience: 'THREE_TO_FIVE',
  industry: 'software',
  about: '目前在加拿大擔任軟體工程師，可以協助履歷與轉職規劃。',
  have_topic: ['resume_review'],
  have_skill: ['react'],
  links: {
    ...defaultValues.links,
    linkedin: 'https://www.linkedin.com/in/jack',
  },
};

function WizardStory({
  initialStepIndex = 0,
  values,
  isSaving = false,
  guard,
}: {
  initialStepIndex?: number;
  values?: Partial<ProfileFormValues>;
  isSaving?: boolean;
  guard?: { userId: number };
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(createProfileFormSchema(true, true)),
    defaultValues: { ...defaultValues, is_mentor: true, ...values },
  });
  return (
    <div className="bg-background-bottom min-h-screen">
      <MentorOnboardingWizard
        form={form}
        locationOptions={locations.map((l) => ({
          value: l.value,
          label: l.text,
        }))}
        locations={locations}
        industries={industries}
        haveTopicCategories={haveTopicCategories}
        haveSkillCategories={haveSkillCategories}
        isSaving={isSaving}
        onAvatarFileChange={() => {}}
        onSubmit={() => console.log('submit', form.getValues())}
        onExit={() => console.log('exit')}
        initialStepIndex={initialStepIndex}
        guard={guard}
      />
    </div>
  );
}

export const Step1Identity: Story = {
  name: '第 1 步：身分資料（姓名＋LinkedIn）',
  render: () => <WizardStory />,
};

export const Step1ValidationErrors: Story = {
  name: '第 1 步：未填就按下一步',
  render: () => <WizardStory />,
  play: async ({ canvasElement }) => {
    const button = Array.from(canvasElement.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('下一步')
    );
    button?.click();
  },
};

export const Step2Basic: Story = {
  name: '第 2 步：基本資料（真人頭像、導師規範）',
  render: () => (
    <WizardStory
      initialStepIndex={1}
      values={{ name: 'Jack', avatar: 'default_1' }}
    />
  ),
};

/** Bonny 12/09 原型（#1015）：手機 390px 為圖示加簡短名稱加 4px 細段。 */
export const Step1IdentityMobile390: Story = {
  name: '第 1 步：身分資料（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory />
    </div>
  ),
};

export const Step2BasicMobile390: Story = {
  name: '第 2 步：基本資料（手機 390px，64px 頭像與文字同列）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={1}
        values={{ name: 'Jack', avatar: 'default_1' }}
      />
    </div>
  ),
};
/**
 * 沒有頭像就按下一步（#1015）：錯誤訊息是頭像與文字列下方的整列，標題與提示
 * 文字不會被蓋住或位移（原型沒有這個狀態，頭像在原型不是必填）。
 */
const clickNext = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const button = Array.from(canvasElement.querySelectorAll('button')).find(
    (b) => b.textContent?.includes('下一步')
  );
  button?.click();
};

export const Step2AvatarError: Story = {
  name: '第 2 步：沒有頭像按下一步（錯誤列）',
  render: () => (
    <WizardStory
      initialStepIndex={1}
      values={{ name: 'Jack', avatar: '', agreed_guidelines: true }}
    />
  ),
  play: clickNext,
};

export const Step2AvatarErrorMobile390: Story = {
  name: '第 2 步：沒有頭像按下一步（手機 390px，錯誤列）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={1}
        values={{ name: 'Jack', avatar: '', agreed_guidelines: true }}
      />
    </div>
  ),
  play: clickNext,
};

export const Step3Expertise: Story = {
  name: '第 3 步：服務與專長',
  render: () => <WizardStory initialStepIndex={2} values={filledValues} />,
};

export const Step4Work: Story = {
  name: '第 4 步：工作經驗',
  render: () => <WizardStory initialStepIndex={3} values={filledValues} />,
};

export const Step5Education: Story = {
  name: '第 5 步：教育經歷',
  render: () => <WizardStory initialStepIndex={4} values={filledValues} />,
};

export const Step6Links: Story = {
  name: '第 6 步：個人連結（不重複詢問 LinkedIn）',
  render: () => <WizardStory initialStepIndex={5} values={filledValues} />,
};

export const Saving: Story = {
  name: '完成建立：送出中',
  render: () => (
    <WizardStory initialStepIndex={5} values={filledValues} isSaving />
  ),
};

/**
 * 離開資料建立（#1022）：點導覽列連結，或第 1 步按上一步，一律跳出提示。
 * 與學員的提示相同（含右上 ×）。載入後自動點「尋找導師」。
 */
export const LeavePrompt: Story = {
  name: '離開資料建立提示（點導覽列，#1022）',
  render: () => (
    <>
      <nav className="bg-light flex gap-6 px-5 py-4">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional plain anchor: guard intercepts document-level clicks */}
        <a href="/" className="font-semibold">
          X-Talent
        </a>
        <a href="/mentors" className="text-text-primary">
          尋找導師
        </a>
      </nav>
      <WizardStory guard={{ userId: 9003 }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const link = Array.from(canvasElement.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('尋找導師')
    );
    link?.click();
  },
};

/** 有上次的草稿（#1022）：第 1 步最下方出現「繼續上次填寫」，點了跳回上次那一步。 */
export const Step1WithSavedDraft: Story = {
  name: '第 1 步：有上次的草稿（繼續上次填寫，#1022）',
  loaders: [
    async () => {
      resumeOnboardingDraftSaving(9004, 'mentor');
      saveOnboardingDraft(9004, 'mentor', {
        step: 2,
        values: filledValues,
      });
      return {};
    },
  ],
  render: () => <WizardStory guard={{ userId: 9004 }} />,
};
