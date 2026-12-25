import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { useForm } from 'react-hook-form';

import { OnboardingStoryWrapper } from '@/components/form-stepper/OnboardingStoryWrapper';
import {
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import { fullPositionCategories } from '@/test/fixtures/positionCategories';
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
  {
    key: 'backend',
    label: '後端',
    options: [
      { value: 'nodejs', label: 'Node.js' },
      { value: 'python', label: 'Python' },
      { value: 'database', label: '資料庫設計' },
    ],
  },
];
/** 12 個選項：選滿 10 個後，其餘兩個鎖住（上限狀態）。 */
const manySkills: Category[] = [
  {
    key: 'all',
    label: '技能',
    options: Array.from({ length: 12 }, (_, i) => ({
      value: `skill_${i + 1}`,
      label: `技能 ${i + 1}`,
    })),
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

function WizardStory({
  initialStepIndex = 0,
  values,
  isSubmitting = false,
  positionCategories = positions,
  guard,
  skillCategories = skills,
  isAccountLoading,
}: {
  initialStepIndex?: number;
  values?: Partial<ProfileFormValues>;
  isSubmitting?: boolean;
  positionCategories?: Category[];
  guard?: { userId: number };
  skillCategories?: Category[];
  isAccountLoading?: boolean;
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: { ...onboardingDefaultValues, ...values },
  });
  return (
    <OnboardingStoryWrapper>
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
        wantSkillCategories={skillCategories}
        wantTopicCategories={topics}
        onAvatarFileChange={() => {}}
        onSelectPresetAvatar={(code) => form.setValue('avatar', code)}
        isSubmitting={isSubmitting}
        onSubmit={async () => {
          console.log('submit', form.getValues());
        }}
        initialStepIndex={initialStepIndex}
        guard={guard}
        isAccountLoading={isAccountLoading}
      />
    </OnboardingStoryWrapper>
  );
}

/** Clicks the first button whose text includes `text` (stories' play steps). */
const clickButton = (root: HTMLElement, text: string) => {
  Array.from(root.querySelectorAll('button'))
    .find((b) => b.textContent?.includes(text))
    ?.click();
};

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

/** 登入資訊還沒載入完成：姓名欄先不能輸入，避免打的字被帳號名稱蓋掉（#1067）。 */
export const Step1AccountLoading: Story = {
  name: '第 1 步：登入資訊載入中（姓名欄唯讀，#1067）',
  render: () => (
    <WizardStory values={{ avatar: 'default_1' }} isAccountLoading />
  ),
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

/**
 * Bonny 原型（#1021）：靠左的標題「你想探索什麼職位？」、後面跟「已選 N / 10」、
 * 副標「可複選」，沒有「Hi 名字」。照原型的標題加紅色 *：職位仍是必填。
 */
export const Step3Positions: Story = {
  name: '第 3 步：探索職位（靠左標題＋已選數＋可複選，#1021）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filled, want_skill: [], want_topic: [] }}
    />
  ),
};

export const Step3PositionsMobile390: Story = {
  name: '第 3 步：探索職位（手機 390px，#1021）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={2}
        values={{ ...filled, want_skill: [], want_topic: [] }}
      />
    </div>
  ),
};

/** 沒選就按下一步：標題旁仍是必填，欄位下方出現原本的錯誤訊息。 */
export const Step3PositionsRequiredError: Story = {
  name: '第 3 步：沒選就按下一步（必填錯誤，#1021）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filled, want_position: [], want_skill: [], want_topic: [] }}
    />
  ),
  play: async ({ canvasElement }) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    clickButton(canvasElement, '下一步');
  },
};

/** 正式資料量（6 組 40 個）：整個步驟在卡片內捲動，上一步／下一步留在卡片底部（#1020）。 */
export const Step3PositionsFullCatalog: Story = {
  name: '第 3 步：探索職位（正式資料量，卡片內捲動，#1020）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filled, want_position: [], want_skill: [], want_topic: [] }}
      positionCategories={fullPositionCategories}
    />
  ),
};

/** 手機 390×844：卡片 608px 高、內容在卡片內捲動，上一步靠左、下一步靠右（#1020）。 */
export const Step3PositionsFullCatalogMobile390: Story = {
  name: '第 3 步：探索職位（正式資料量，手機 390px，卡片內捲動，#1020）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={2}
        values={{
          ...filled,
          want_position: [],
          want_skill: [],
          want_topic: [],
        }}
        positionCategories={fullPositionCategories}
      />
    </div>
  ),
};

/** 桌機左右兩欄；「已選 N / 10」跟在欄位名後面（#1021）。 */
export const Step4Preferences: Story = {
  name: '第 4 步：交流偏好（兩欄並排、計數跟在欄位名後，#1021）',
  render: () => <WizardStory initialStepIndex={3} values={filled} />,
};

export const Step4PreferencesEmpty: Story = {
  name: '第 4 步：交流偏好（尚未選擇）',
  render: () => (
    <WizardStory
      initialStepIndex={3}
      values={{ ...filled, want_skill: [], want_topic: [] }}
    />
  ),
};

export const Step4PreferencesMobile390: Story = {
  name: '第 4 步：交流偏好（手機 390px 單欄，#1021）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={3}
        values={{
          ...filled,
          want_skill: ['react', 'typescript', 'nextjs'],
        }}
      />
    </div>
  ),
};

/** 點「＋新增技能」：畫面置中的對話框、分組預設展開（含每組計數）、完成與 ×。 */
export const Step4SkillDialog: Story = {
  name: '第 4 步：選擇技能對話框（#1021）',
  render: () => (
    <WizardStory
      initialStepIndex={3}
      values={{ ...filled, want_skill: ['react'] }}
    />
  ),
  play: async ({ canvasElement }) => {
    clickButton(canvasElement, '新增技能');
  },
};

export const Step4SkillDialogMobile390: Story = {
  name: '第 4 步：選擇技能對話框（手機 390px，#1021）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={3}
        values={{ ...filled, want_skill: ['react'] }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    clickButton(canvasElement, '新增技能');
  },
};

/** 已選滿 10 項：其餘未選項目鎖住，已選的仍可取消，底部說明原因。 */
export const Step4SkillDialogLimit: Story = {
  name: '第 4 步：選擇技能對話框（已選滿 10 項，#1021）',
  render: () => (
    <WizardStory
      initialStepIndex={3}
      values={{
        ...filled,
        want_skill: Array.from({ length: 10 }, (_, i) => `skill_${i + 1}`),
      }}
      skillCategories={manySkills}
    />
  ),
  play: async ({ canvasElement }) => {
    clickButton(canvasElement, '新增技能');
  },
};

export const Step4TopicDialog: Story = {
  name: '第 4 步：選擇主題對話框（#1021）',
  render: () => <WizardStory initialStepIndex={3} values={filled} />,
  play: async ({ canvasElement }) => {
    clickButton(canvasElement, '新增主題');
  },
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

/**
 * 離開資料建立（#1022）：點網站 Logo 或導覽列連結，一律跳出提示（第 1 步沒填也會），
 * 資料已自動存在 localStorage。繼續填寫、× 與 Esc 留在原頁，離開前往點的連結。
 * 這個 story 用一條假的導覽列示範，載入後自動點「尋找導師」。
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
      <WizardStory guard={{ userId: 9002 }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const link = Array.from(canvasElement.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('尋找導師')
    );
    link?.click();
  },
};

const savedDraftLoader = async () => {
  resumeOnboardingDraftSaving(9001, 'mentee');
  saveOnboardingDraft(9001, 'mentee', {
    step: 2,
    values: { ...filled, want_position: ['frontend_engineer'] },
  });
  return {};
};

/**
 * 有上次的草稿（#1022）：第 1 步姓名欄下方出現「繼續上次填寫」，點了帶回資料並跳到上次那一步。
 * 沒草稿、換帳號、或已經開始輸入時不會出現。
 */
export const Step1WithSavedDraft: Story = {
  name: '第 1 步：有上次的草稿（繼續上次填寫，#1022）',
  loaders: [savedDraftLoader],
  render: () => <WizardStory guard={{ userId: 9001 }} />,
};

export const Step1WithSavedDraftMobile390: Story = {
  name: '第 1 步：有上次的草稿（手機 390px，#1022）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  loaders: [savedDraftLoader],
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory guard={{ userId: 9001 }} />
    </div>
  ),
};

const clickNextWhenReady = async ({
  canvasElement,
}: {
  canvasElement: HTMLElement;
}) => {
  const findNext = () =>
    Array.from(canvasElement.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('下一步')
    );
  for (let i = 0; i < 50 && !findNext(); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  findNext()?.click();
};

/**
 * 有草稿、姓名沒填就按下一步（#1022）：姓名欄出現紅字錯誤訊息，
 * 「繼續上次填寫」貼在訊息下方約 4px，不蓋到訊息。
 */
export const Step1WithSavedDraftNameError: Story = {
  name: '第 1 步：有草稿且按下一步後姓名出錯（#1022）',
  loaders: [savedDraftLoader],
  render: () => <WizardStory guard={{ userId: 9001 }} />,
  play: clickNextWhenReady,
};

export const Step1WithSavedDraftNameErrorMobile390: Story = {
  name: '第 1 步：有草稿且按下一步後姓名出錯（手機 390px，#1022）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  loaders: [savedDraftLoader],
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory guard={{ userId: 9001 }} />
    </div>
  ),
  play: clickNextWhenReady,
};
