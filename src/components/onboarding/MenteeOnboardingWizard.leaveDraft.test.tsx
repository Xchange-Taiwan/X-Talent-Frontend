import { zodResolver } from '@hookform/resolvers/zod';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Records the links that were really followed (the replayed click). */
const mockPush = vi.fn();
const follow = (event: React.MouseEvent<HTMLAnchorElement>) => {
  event.preventDefault();
  mockPush(event.currentTarget.getAttribute('href'));
};
vi.mock('@/lib/analytics', () => ({
  trackButtonClick: vi.fn(),
  trackEvent: vi.fn(),
  trackFormValidationFailed: vi.fn(),
}));
vi.mock('@/components/profile/edit/AvatarSection', () => ({
  AvatarSection: ({
    onFileChange,
    onSelectPresetAvatar,
  }: {
    onFileChange: (file: File) => void;
    onSelectPresetAvatar?: (code: string) => void;
  }) => (
    <div data-testid="avatar-section">
      <button
        type="button"
        onClick={() =>
          onFileChange(new File(['x'], 'me.png', { type: 'image/png' }))
        }
      >
        upload-photo
      </button>
      <button type="button" onClick={() => onSelectPresetAvatar?.('default_4')}>
        pick-preset
      </button>
    </div>
  ),
}));
vi.mock('@/components/profile/edit/Fields', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/profile/edit/Fields')>();
  return {
    ...actual,
    SelectField: ({ name }: { name: string }) => (
      <div data-testid={`select-${name}`} />
    ),
  };
});

import {
  getOnboardingDraftKey,
  loadOnboardingDraft,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import {
  onboardingDefaultValues,
  onboardingFormSchema,
  type ProfileFormValues,
} from '@/schemas/profileSchema';
import type { Category } from '@/types/category';

import { MenteeOnboardingWizard } from './MenteeOnboardingWizard';

const POSITIONS: Category[] = [
  {
    key: 'software',
    label: '軟體開發',
    options: [
      { value: 'fe', label: '前端工程師' },
      { value: 'be', label: '後端工程師' },
    ],
  },
];

function Harness({
  guard,
  initialStepIndex,
  onFileChange = vi.fn(),
}: {
  guard?: { userId: number | undefined };
  initialStepIndex?: number;
  onFileChange?: (file: File) => void;
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(onboardingFormSchema),
    defaultValues: { ...onboardingDefaultValues, name: '' },
  });
  return (
    <>
      <header>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional plain anchor: guard intercepts document-level clicks */}
        <a href="/" aria-label="Go to homepage" onClick={follow}>
          logo
        </a>
        <a href="/mentors" onClick={follow}>
          尋找導師
        </a>
        <a href="https://example.com/outside" onClick={follow}>
          外部連結
        </a>
        <a href="/about" target="_blank" rel="noreferrer" onClick={follow}>
          新分頁
        </a>
      </header>
      <MenteeOnboardingWizard
        form={form}
        locationOptions={[{ value: 'TWN', label: '台灣' }]}
        industries={[{ subject_group: 'TECH', subject: '科技業' }]}
        wantPositionCategories={POSITIONS}
        wantSkillCategories={POSITIONS}
        wantTopicCategories={POSITIONS}
        onAvatarFileChange={(file) => {
          form.setValue('avatarFile', file, { shouldDirty: true });
          onFileChange(file);
        }}
        onSelectPresetAvatar={(code) =>
          form.setValue('avatar', code, { shouldDirty: true })
        }
        isSubmitting={false}
        onSubmit={async () => {}}
        initialStepIndex={initialStepIndex}
        guard={guard}
      />
    </>
  );
}

const draftOf = (userId = 7) => loadOnboardingDraft(userId, 'mentee');

describe('MenteeOnboardingWizard leave prompt (#1022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/auth/onboarding');
    window.localStorage.clear();
    resumeOnboardingDraftSaving(7, 'mentee');
    resumeOnboardingDraftSaving(8, 'mentee');
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows 離開資料建立 on step 1 with nothing typed when the logo is clicked', async () => {
    render(<Harness guard={{ userId: 7 }} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Go to homepage' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('離開資料建立');
    expect(dialog).toHaveTextContent('已填寫的資料會保留');
    expect(screen.getByRole('button', { name: '繼續填寫' })).toBeVisible();
    expect(screen.getByRole('button', { name: '離開' })).toBeVisible();
    expect(screen.getByRole('button', { name: '關閉' })).toBeVisible();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows it for a header navigation link on a later step too', async () => {
    render(<Harness guard={{ userId: 7 }} initialStepIndex={2} />);
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('離開資料建立');
  });

  it('離開 goes to the link that was clicked', async () => {
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));
    fireEvent.click(await screen.findByRole('button', { name: '離開' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/mentors');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    [
      '繼續填寫',
      (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: '繼續填寫' })),
    ],
    [
      '×',
      (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: '關閉' })),
    ],
    [
      'Esc',
      (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}'),
    ],
  ])('%s stays on the page without navigating', async (_label, act_) => {
    const user = userEvent.setup();
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(screen.getByRole('link', { name: 'Go to homepage' }));
    await screen.findByRole('dialog');

    await act_(user);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { level: 2, name: '個人資料' })
    ).toBeInTheDocument();
  });

  it('puts keyboard focus on 繼續填寫 and keeps it inside the dialog', async () => {
    const user = userEvent.setup();
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(screen.getByRole('link', { name: 'Go to homepage' }));
    const stay = await screen.findByRole('button', { name: '繼續填寫' });
    expect(stay).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: '離開' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: '關閉' })).toHaveFocus();
    await user.tab();
    expect(stay).toHaveFocus();
  });

  it('does not intercept external links, new-tab links or modified clicks', () => {
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(screen.getByRole('link', { name: '外部連結' }));
    fireEvent.click(screen.getByRole('link', { name: '新分頁' }));
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }), {
      ctrlKey: true,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds no browser beforeunload prompt', () => {
    const add = vi.spyOn(window, 'addEventListener');
    render(<Harness guard={{ userId: 7 }} />);
    expect(add.mock.calls.map(([type]) => type)).not.toContain('beforeunload');
    add.mockRestore();
  });

  it('does nothing without a guard (Storybook / standalone use)', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('link', { name: 'Go to homepage' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();
  });
});

describe('MenteeOnboardingWizard draft (#1022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    window.history.pushState({}, '', '/auth/onboarding');
    window.localStorage.clear();
    resumeOnboardingDraftSaving(7, 'mentee');
    resumeOnboardingDraftSaving(8, 'mentee');
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opening the page does not write a draft or touch an existing one', async () => {
    saveOnboardingDraft(7, 'mentee', { step: 2, values: { name: 'Saved' } });
    render(<Harness guard={{ userId: 7 }} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(draftOf()).toMatchObject({ step: 2, values: { name: 'Saved' } });
  });

  it('saves typed values and the step after a short pause, under this user and role', async () => {
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: '陳大明' },
    });
    expect(draftOf()).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(draftOf()).toMatchObject({ step: 0, values: { name: '陳大明' } });
    expect(
      window.localStorage.getItem(getOnboardingDraftKey(7, 'mentee') as string)
    ).not.toBeNull();
    expect(draftOf(8)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await screen.findByRole('heading', { level: 2, name: '職涯背景' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(draftOf()?.step).toBe(1);
  });

  it('keeps skills picked in the #1021 dialog in the draft', async () => {
    render(<Harness guard={{ userId: 7 }} initialStepIndex={3} />);
    fireEvent.click(await screen.findByRole('button', { name: '新增技能' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('checkbox', { name: '前端工程師' })
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(draftOf()).toMatchObject({
      step: 3,
      values: { want_skill: ['fe'] },
    });
  });
  it('keeps nothing until a user id is known', async () => {
    render(<Harness guard={{ userId: undefined }} />);
    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: 'Early' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(window.localStorage.length).toBe(0);
  });

  it('shows 繼續上次填寫 on step 1 only when this user has a draft', async () => {
    saveOnboardingDraft(8, 'mentee', { step: 1, values: { name: 'Other' } });
    const { unmount } = render(<Harness guard={{ userId: 7 }} />);
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();
    unmount();

    saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'Mine' } });
    render(<Harness guard={{ userId: 7 }} />);
    expect(
      await screen.findByRole('button', { name: '繼續上次填寫' })
    ).toBeVisible();
  });

  it('puts 繼續上次填寫 right under the 姓名 input, and below the error message once 姓名 shows one', async () => {
    saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'Mine' } });
    render(<Harness guard={{ userId: 7 }} />);
    const wrapper = (
      await screen.findByRole('button', { name: '繼續上次填寫' })
    ).parentElement as HTMLElement;
    expect(wrapper).toHaveClass('-mt-6');

    // 下一步 with an empty 姓名 shows the message; the link keeps the step gap.
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await screen.findByText('請填寫 1–20 字的姓名')).toBeVisible();
    expect(
      screen.getByRole('button', { name: '繼續上次填寫' }).parentElement
    ).not.toHaveClass('-mt-6');
  });

  it('繼續上次填寫 brings back the values and jumps to the saved step', async () => {
    saveOnboardingDraft(7, 'mentee', {
      step: 2,
      values: {
        name: '陳大明',
        location: 'TWN',
        years_of_experience: 'ONE_TO_THREE',
        avatar: 'default_3',
        want_position: ['fe'],
      },
    });
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(
      await screen.findByRole('button', { name: '繼續上次填寫' })
    );

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: /你想探索什麼職位？/,
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '前端工程師' })).toBeChecked();
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();

    // Back on step 1 the name is there and the link does not return.
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    fireEvent.click(await screen.findByRole('button', { name: '上一步' }));
    expect(await screen.findByPlaceholderText('請輸入姓名')).toHaveValue(
      '陳大明'
    );
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();
  });

  it('shows restored skills and topics as chips in the #1021 preference pickers', async () => {
    saveOnboardingDraft(7, 'mentee', {
      step: 3,
      values: { want_skill: ['fe'], want_topic: ['be'] },
    });
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(
      await screen.findByRole('button', { name: '繼續上次填寫' })
    );

    expect(await screen.findAllByText('已選 1 / 10')).toHaveLength(2);
    expect(screen.getByText('前端工程師')).toBeInTheDocument();
    expect(screen.getByText('後端工程師')).toBeInTheDocument();
  });
  it('typing instead of resuming overwrites the draft and hides the link', async () => {
    saveOnboardingDraft(7, 'mentee', { step: 2, values: { name: 'Old' } });
    render(<Harness guard={{ userId: 7 }} />);
    await screen.findByRole('button', { name: '繼續上次填寫' });

    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: 'New' },
    });
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(draftOf()).toMatchObject({ step: 0, values: { name: 'New' } });
  });

  it('stores a preset avatar but never an uploaded photo', async () => {
    render(<Harness guard={{ userId: 7 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'upload-photo' }));
    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: 'Jack' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    let raw = window.localStorage.getItem(
      getOnboardingDraftKey(7, 'mentee') as string
    ) as string;
    expect(raw).not.toContain('avatarFile');
    expect(draftOf()?.values.avatar).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'pick-preset' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    raw = window.localStorage.getItem(
      getOnboardingDraftKey(7, 'mentee') as string
    ) as string;
    expect(draftOf()?.values.avatar).toBe('default_4');
    expect(raw).not.toContain('avatarFile');
  });

  it('flushes a pending save when the wizard unmounts (離開 right after typing)', () => {
    const { unmount } = render(<Harness guard={{ userId: 7 }} />);
    fireEvent.change(screen.getByPlaceholderText('請輸入姓名'), {
      target: { value: 'Quick' },
    });
    expect(draftOf()).toBeNull();
    unmount();
    expect(draftOf()).toMatchObject({ values: { name: 'Quick' } });
  });
});
