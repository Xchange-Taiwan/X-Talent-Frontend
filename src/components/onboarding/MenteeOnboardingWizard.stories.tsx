import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { useForm } from 'react-hook-form';

import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';

import { MenteeOnboardingWizard } from './MenteeOnboardingWizard';

const meta: Meta<typeof MenteeOnboardingWizard> = {
  title: '業務模組元件/新手引導(Onboarding)/MenteeOnboardingWizard',
  component: MenteeOnboardingWizard,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof MenteeOnboardingWizard>;

const positions: Category[] = [
  {
    key: 'software',
    label: '軟體與資料',
    options: [
      { value: 'frontend_engineer', label: '前端工程師' },
      { value: 'backend_engineer', label: '後端工程師' },
      { value: 'data_analyst', label: '資料分析師' },
    ],
  },
  {
    key: 'product',
    label: '產品、設計與商業',
    options: [
      { value: 'uiux_designer', label: 'UI/UX 設計師' },
      { value: 'product_manager', label: '產品經理' },
    ],
  },
];
const skills: Category[] = [
  {
    key: 'frontend',
    label: '前端',
    options: [
      { value: 'react', label: 'React' },
      { value: 'typescript', label: 'TypeScript' },
      { value: 'nextjs', label: 'Next.js' },
    ],
  },
];
const topics: Category[] = [
  {
    key: 'career',
    label: '職涯',
    options: [
      { value: 'resume_review', label: '履歷健檢' },
      { value: 'mock_interview', label: '模擬面試' },
      { value: 'career_planning', label: '職涯規劃' },
    ],
  },
];

/** Same shape as the real position catalog (6 groups, 40 positions). */
const opt = (labels: string[], prefix: string) =>
  labels.map((label, i) => ({ value: `${prefix}_${i}`, label }));
const fullPositionCatalog: Category[] = [
  {
    key: 'cs',
    label: '客服業務',
    options: opt(['客服專員', '業務代表', '客戶成功經理', '售前顧問'], 'cs'),
  },
  {
    key: 'fin',
    label: '財務金融',
    options: opt(['財務分析師', '會計師', '投資分析師'], 'fin'),
  },
  {
    key: 'mkt',
    label: '行銷企劃',
    options: opt(
      ['數位行銷', '品牌行銷', '內容行銷', '社群經營', '行銷企劃', '成長駭客'],
      'mkt'
    ),
  },
  {
    key: 'ops',
    label: '行政營運',
    options: opt(
      ['人資專員', '營運專員', '專案經理', '行政助理', '採購專員'],
      'ops'
    ),
  },
  {
    key: 'pd',
    label: '產品設計',
    options: opt(
      [
        '產品經理',
        'UI 設計師',
        'UX 設計師',
        'UX 研究員',
        '視覺設計師',
        '產品營運',
        '技術產品經理',
      ],
      'pd'
    ),
  },
  {
    key: 'sw',
    label: '軟體開發',
    options: opt(
      [
        '前端工程師',
        '後端工程師',
        '全端工程師',
        'iOS 工程師',
        'Android 工程師',
        '資料工程師',
        '資料分析師',
        '資料科學家',
        'AI 工程師',
        '機器學習工程師',
        'DevOps 工程師',
        'SRE 工程師',
        '測試工程師',
        '資安工程師',
        '韌體工程師',
      ],
      'sw'
    ),
  },
];

function WizardStory({
  initialStepIndex = 0,
  values,
  isSubmitting = false,
  positionCategories = positions,
}: {
  initialStepIndex?: number;
  values?: Partial<ProfileFormValues>;
  isSubmitting?: boolean;
  positionCategories?: Category[];
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: { ...onboardingDefaultValues, ...values },
  });
  return (
    <div className="bg-background-bottom min-h-screen">
      <MenteeOnboardingWizard
        form={form}
        locationOptions={[
          { value: 'TWN', label: '台灣' },
          { value: 'CAN', label: '加拿大' },
        ]}
        industries={[
          { subject_group: 'software', subject: '軟體及網路相關業' },
          { subject_group: 'design', subject: '設計及創意相關業' },
        ]}
        wantPositionCategories={positionCategories}
        wantSkillCategories={skills}
        wantTopicCategories={topics}
        onAvatarFileChange={() => {}}
        onSelectPresetAvatar={(code) => form.setValue('avatar', code)}
        isSubmitting={isSubmitting}
        onSubmit={async () => {
          console.log('submit', form.getValues());
        }}
        initialStepIndex={initialStepIndex}
      />
    </div>
  );
}

const filled: Partial<ProfileFormValues> = {
  name: '陳大明',
  avatar: 'default_1',
  location: 'TWN',
  years_of_experience: 'ONE_TO_THREE',
  industry: 'software',
  want_position: ['frontend_engineer', 'backend_engineer'],
  want_skill: ['react'],
  want_topic: ['resume_review'],
};

export const Step1Profile: Story = {
  name: '第 1 步：個人資料',
  render: () => <WizardStory values={{ avatar: 'default_1' }} />,
};

/**
 * Bonny 12/09 原型（#1015）：桌機為 928px 卡片＋編號進度列；手機 390px 為圖示加
 * 簡短名稱加 4px 細段。第 1 步的頭像是一個按鈕，點下去開對話框。
 */
export const Step1ProfileMobile390: Story = {
  name: '第 1 步：個人資料（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory values={{ avatar: 'default_1' }} />
    </div>
  ),
};

export const Step2CareerMobile390: Story = {
  name: '第 2 步：職涯背景（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory initialStepIndex={1} values={{ name: '陳大明' }} />
    </div>
  ),
};
export const Step2Career: Story = {
  name: '第 2 步：職涯背景',
  render: () => (
    <WizardStory initialStepIndex={1} values={{ name: '陳大明' }} />
  ),
};

/**
 * 地區、工作年資空著按下一步：下拉外框變紅、焦點移到第一個錯誤欄位（#1005）。
 * 不加錯誤摘要橫幅，錯誤只顯示在各欄位下方。
 */
export const Step2CareerValidationErrors: Story = {
  name: '第 2 步：未選就按下一步（下拉紅框，#1005）',
  render: () => (
    <WizardStory
      initialStepIndex={1}
      values={{ name: '陳大明', location: '', years_of_experience: '' }}
    />
  ),
  play: async ({ canvasElement }) => {
    const button = Array.from(canvasElement.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('下一步')
    );
    button?.click();
  },
};

export const Step3Positions: Story = {
  name: '第 3 步：探索職位（頁內分組勾選，#1014）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filled, want_skill: [], want_topic: [] }}
    />
  ),
};

/** 正式資料量（6 組 40 個）：只捲清單，上一步／下一步留在卡片底部。 */
export const Step3PositionsFullCatalog: Story = {
  name: '第 3 步：探索職位（正式資料量，清單內捲動，#1014）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filled, want_position: [], want_skill: [], want_topic: [] }}
      positionCategories={fullPositionCatalog}
    />
  ),
};

export const Step4Preferences: Story = {
  name: '第 4 步：交流偏好（技能、主題不分職位，#1000）',
  render: () => <WizardStory initialStepIndex={3} values={filled} />,
};

/**
 * 第 4 步按「完成建立」時，第 2 步的地區是空的：跳回「職涯背景」，地區下拉顯示錯誤、取得焦點，
 * 並捲到導覽列下方（導覽列 + 公告橫幅 + 16px，#1003 / #1005）。
 */
export const JumpBackToInvalidStep: Story = {
  name: '完成建立：跳回有錯誤的步驟（#1003）',
  render: () => (
    <WizardStory initialStepIndex={3} values={{ ...filled, location: '' }} />
  ),
  play: async ({ canvasElement }) => {
    // Wait out the double-click guard after the first render.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const button = Array.from(canvasElement.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('完成建立')
    );
    button?.click();
  },
};

export const Submitting: Story = {
  name: '完成建立：送出中',
  render: () => (
    <WizardStory initialStepIndex={3} values={filled} isSubmitting />
  ),
};
