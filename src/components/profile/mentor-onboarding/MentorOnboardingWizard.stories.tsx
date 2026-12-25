import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { useForm } from 'react-hook-form';

import { OnboardingStoryWrapper } from '@/components/form-stepper/OnboardingStoryWrapper';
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
// Same group sizes as Bonny's mentor prototype: 服務 0 / 5, 技能 0 / 12.
const haveTopicCategories: Category[] = [
  {
    key: 'service',
    label: '服務',
    options: [
      { value: 'resume_review', label: '履歷健檢' },
      { value: 'portfolio_review', label: '作品集檢視' },
      { value: 'career_planning', label: '職涯規劃' },
      { value: 'mock_interview', label: '模擬面試' },
      { value: 'frontend_architecture', label: '前端架構設計' },
    ],
  },
];
const haveSkillCategories: Category[] = [
  {
    key: 'skill',
    label: '技能',
    options: [
      { value: 'ui_design', label: 'UI Design' },
      { value: 'ux_research', label: 'UX Research' },
      { value: 'design_system', label: '設計系統' },
      { value: 'figma', label: 'Figma' },
      { value: 'product_strategy', label: '產品策略' },
      { value: 'cross_team', label: '跨部門協作' },
      { value: 'react', label: 'React' },
      { value: 'typescript', label: 'TypeScript' },
      { value: 'nextjs', label: 'Next.js' },
      { value: 'javascript', label: 'JavaScript' },
      { value: 'testing', label: '軟體測試' },
      { value: 'system_design', label: '系統設計' },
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
    <OnboardingStoryWrapper>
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
    </OnboardingStoryWrapper>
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

/**
 * 照 Design Hub（#1060）：標題靠左、星號在欄位名前；導師規範在頭像下方；
 * 桌機地區、工作年資、產業排成一行（1 : 1 : 1.2）。
 */
export const Step2Basic: Story = {
  name: '第 2 步：基本資料（頭像、導師規範、三欄一行，#1060）',
  render: () => (
    <WizardStory
      initialStepIndex={1}
      values={{ name: 'Jack', avatar: 'default_1' }}
    />
  ),
};

/**
 * Bonny 12/09 原型（#1015）：手機 390px 為圖示加簡短名稱加 4px 細段。
 * 導師原型的手機版按鈕是 48px 高、文字 16px（上一步／下一步 88×48，完成建立 104×48），
 * 學員原型和所有桌機版仍是 82×44、14px（#1020）。
 */
export const Step1IdentityMobile390: Story = {
  name: '第 1 步：身分資料（手機 390px，按鈕 48px 高、文字 16px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory />
    </div>
  ),
};

/** 未填就按下一步：焦點在第一個錯誤欄位（導師規範），捲到看得見的位置（#1060）。 */
export const Step2ValidationErrors: Story = {
  name: '第 2 步：未勾導師規範就按下一步（#1060）',
  render: () => (
    <WizardStory
      initialStepIndex={1}
      values={{ name: 'Jack', avatar: filledValues.avatar }}
    />
  ),
  play: async (context) => clickNext(context),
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

/** 導師第 3 步（#1021）：欄位名後接「已選 N / 10」與一行提示。 */
export const Step3Expertise: Story = {
  name: '第 3 步：服務與專長',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filledValues, have_topic: [], have_skill: [] }}
    />
  ),
};

export const Step3ExpertiseWithChips: Story = {
  name: '第 3 步：服務與專長（已選標籤）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{
        ...filledValues,
        have_topic: ['resume_review', 'career_planning'],
        have_skill: ['react', 'typescript', 'figma'],
      }}
    />
  ),
};

/** 未選就按下一步：兩欄都維持必填，錯誤訊息照舊。 */
export const Step3ExpertiseValidationErrors: Story = {
  name: '第 3 步：未選就按下一步（必填）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filledValues, have_topic: [], have_skill: [] }}
    />
  ),
  play: clickNext,
};

const openPicker =
  (text: string, tick: string[] = []) =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    Array.from(canvasElement.querySelectorAll('button'))
      .find((b) => b.textContent?.includes(text))
      ?.click();
    if (tick.length === 0) return;
    // The popover / sheet is portalled to <body>.
    await new Promise((resolve) => setTimeout(resolve, 150));
    for (const label of tick) {
      const box = Array.from(
        document.querySelectorAll<HTMLElement>('[role="dialog"] label')
      )
        .find((l) => l.textContent?.trim() === label)
        ?.querySelector<HTMLElement>('[role="checkbox"]');
      // Only tick what is not ticked yet, so a re-run of the story is harmless.
      if (box?.getAttribute('aria-checked') === 'false') box.click();
      // Let React re-render between ticks, like a real user.
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };

/** 「＋新增服務」：按鈕下方展開 360px 下拉（非置中對話框），分組預設展開；個人資料編輯頁不變。 */
export const Step3ExpertiseServiceDropdown: Story = {
  name: '第 3 步：新增服務下拉選擇器（桌機）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filledValues, have_topic: [], have_skill: [] }}
    />
  ),
  play: openPicker('新增服務'),
};

/** 「＋新增技能」：下方放不下 427px 高的清單，自動翻到按鈕上方。 */
export const Step3ExpertiseSkillDropdown: Story = {
  name: '第 3 步：新增技能下拉選擇器（桌機，翻到按鈕上方）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filledValues, have_topic: [], have_skill: [] }}
    />
  ),
  play: openPicker('新增技能'),
};

export const Step3ExpertiseServiceDropdownSelected: Story = {
  name: '第 3 步：新增服務下拉選擇器（已勾 2 項）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{ ...filledValues, have_topic: [], have_skill: [] }}
    />
  ),
  play: openPicker('新增服務', ['履歷健檢', '職涯規劃']),
};

export const Step3ExpertiseSkillDropdownLimit: Story = {
  name: '第 3 步：新增技能下拉選擇器（已達 10 項）',
  render: () => (
    <WizardStory
      initialStepIndex={2}
      values={{
        ...filledValues,
        have_topic: [],
        have_skill: [
          'ui_design',
          'ux_research',
          'design_system',
          'figma',
          'product_strategy',
          'cross_team',
          'react',
          'typescript',
          'nextjs',
          'javascript',
        ],
      }}
    />
  ),
  play: openPicker('新增技能'),
};

export const Step3ExpertiseMobile390: Story = {
  name: '第 3 步：服務與專長（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={2}
        values={{ ...filledValues, have_topic: [], have_skill: [] }}
      />
    </div>
  ),
};

/** 手機 390×844：選擇器改為底部面板，有「搜尋並選擇…」標題、× 與「完成選擇」。 */
export const Step3ExpertiseSkillSheetMobile390: Story = {
  name: '第 3 步：新增技能底部面板（手機 390px）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory
        initialStepIndex={2}
        values={{ ...filledValues, have_topic: [], have_skill: [] }}
      />
    </div>
  ),
  play: openPicker('新增技能'),
};

export const Step4Work: Story = {
  name: '第 4 步：工作經驗',
  render: () => <WizardStory initialStepIndex={3} values={filledValues} />,
};

/** 最後一步的「完成建立」手機版 104×48、16px（導師原型，#1020）。 */
export const Step6LinksMobile390: Story = {
  name: '第 6 步：個人連結（手機 390px，完成建立 104×48）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory initialStepIndex={5} values={filledValues} />
    </div>
  ),
};

/** 手機 390×844：工作經驗內容長，只在卡片內捲動，上一步／下一步固定在卡片底部（#1020）。 */
export const Step4WorkMobile390: Story = {
  name: '第 4 步：工作經驗（手機 390px，卡片內捲動，#1020）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory initialStepIndex={3} values={filledValues} />
    </div>
  ),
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

const savedDraftLoader = async () => {
  resumeOnboardingDraftSaving(9004, 'mentor');
  saveOnboardingDraft(9004, 'mentor', {
    step: 2,
    values: filledValues,
  });
  return {};
};
/** 有上次的草稿（#1022）：第 1 步最下方出現「繼續上次填寫」，點了跳回上次那一步。 */
export const Step1WithSavedDraft: Story = {
  name: '第 1 步：有上次的草稿（繼續上次填寫，#1022）',
  loaders: [savedDraftLoader],
  render: () => <WizardStory guard={{ userId: 9004 }} />,
};

export const Step1WithSavedDraftMobile390: Story = {
  name: '第 1 步：有上次的草稿（手機 390px，#1022）',
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  loaders: [savedDraftLoader],
  render: () => (
    <div className="mx-auto w-[390px]">
      <WizardStory guard={{ userId: 9004 }} />
    </div>
  ),
};
