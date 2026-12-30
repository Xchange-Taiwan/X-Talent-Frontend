import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// This file intentionally does NOT mock @/hooks/useUnsavedChangesPrompt or
// @/components/profile/edit/EditPageHeader (unlike container.test.tsx), so at
// least one test exercises the real interception logic wired into the real
// page, not the fully-mocked hook.

const mockPush = vi.fn();
const mockSearchParamsGet = vi.fn().mockReturnValue(null);
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({ get: mockSearchParamsGet }),
}));

const mockSessionState = vi.hoisted(() => ({
  data: { user: { id: '1' } } as { user: { id: string } } | null,
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: mockSessionState.data, update: vi.fn() }),
}));

const mockUseUserProfileDto = vi.fn().mockReturnValue({
  userDto: null,
  error: null,
});
vi.mock('@/hooks/user/user-data/useUserProfileDto', () => ({
  useUserProfileDto: (...args: unknown[]) => mockUseUserProfileDto(...args),
}));

vi.mock('@/lib/profile/saveProfile', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/profile/saveProfile')>();
  return {
    ...actual,
    commitProfileMutation: vi.fn().mockResolvedValue({}),
  };
});

vi.mock('@/hooks/user/auth/useProfileAuth', () => ({
  useProfileAuth: () => ({ isAuthorized: true }),
}));

vi.mock('@/hooks/user/profile/useBackgroundAvatarUpload', () => ({
  useBackgroundAvatarUpload: () => ({
    stage: vi.fn(),
    kickOff: vi.fn(),
    resolve: vi.fn(),
    markCommitted: vi.fn(),
    rollback: vi.fn(),
    abort: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/user/country/useLocations', () => ({
  default: () => ({ locations: [] }),
}));

vi.mock('@/hooks/user/tags/useTagCatalog', () => ({
  default: () => ({
    industry: [],
    have_topic: [],
    have_skill: [],
    want_position: [],
    want_skill: [],
    want_topic: [],
  }),
}));

vi.mock('@/components/profile/edit/AvatarSection', () => ({
  AvatarSection: () => <div data-testid="avatar-section" />,
  AvatarFieldError: () => null,
}));
vi.mock('@/components/profile/edit/JobExperienceSection', () => ({
  JobExperienceSection: () => <div data-testid="job-experience-section" />,
}));
vi.mock('@/components/profile/edit/educationSection/educationSection', () => ({
  EducationSection: () => <div data-testid="education-section" />,
}));
// Keep TextField/TextareaField real (needed to actually dirty the form) but
// stub the heavier Radix-backed Select/Combobox fields.
vi.mock('@/components/profile/edit/Fields', async (importActual) => {
  const actual =
    await importActual<typeof import('@/components/profile/edit/Fields')>();
  return {
    ...actual,
    SelectField: () => <div />,
    ComboboxField: () => <div />,
  };
});
vi.mock('@/components/profile/edit/CategoryMultiSelectField', () => ({
  CategoryMultiSelectField: () => <div />,
}));
vi.mock('@/components/profile/edit/Section', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/components/profile/edit/Section')
  >()),
  Section: ({ id, children }: { id?: string; children: React.ReactNode }) => (
    <div id={id}>{children}</div>
  ),
  SectionAddButton: ({ children }: { children: React.ReactNode }) => (
    <button type="button">{children}</button>
  ),
  SectionEmptyHint: () => null,
}));
vi.mock('@/components/profile/edit/LinkSection', () => ({
  LinksSection: () => <div data-testid="links-section" />,
}));

import { getAnalyticsClickPayloadFromElement } from '@/lib/analytics';
import {
  loadOnboardingDraft,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import { MENTOR_ONBOARDING_KEY } from '@/lib/routes';
import type { TagCatalogsByBucket } from '@/types/tagCatalog';
import type { MentorProfileVO } from '@/types/user';

import EditProfileContainer from './container';

describe('EditProfileContainer unsaved-changes interception (integration, real hook)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSessionState.data = { user: { id: '1' } };
    mockSearchParamsGet.mockReturnValue(null);
    mockUseUserProfileDto.mockReturnValue({
      userDto: {} as unknown as MentorProfileVO,
      error: null,
    });
  });

  it('intercepts leaving via the header back/cancel button once the form is dirty, using the real useUnsavedChangesPrompt hook', async () => {
    render(
      <EditProfileContainer
        pageUserId="1"
        initialTagCatalog={{} as unknown as TagCatalogsByBucket}
      />
    );

    // Dirty the form through a real, unmocked field.
    const nameInput = await screen.findByPlaceholderText('請輸入姓名');
    fireEvent.change(nameInput, { target: { value: 'Jonas' } });
    await waitFor(() => expect(nameInput).toHaveValue('Jonas'));

    const cancelButton = screen.getByRole('button', { name: '取消' });
    fireEvent.click(cancelButton);

    // Real interception: the confirm dialog opens instead of navigating away.
    expect(await screen.findByText('尚未儲存的變更')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();

    // Cancel leaving: dialog closes, stays on the page, input untouched.
    fireEvent.click(screen.getByRole('button', { name: '繼續編輯' }));
    await waitFor(() =>
      expect(screen.queryByText('尚未儲存的變更')).not.toBeInTheDocument()
    );
    expect(mockPush).not.toHaveBeenCalled();
    expect(nameInput).toHaveValue('Jonas');

    // Trigger the prompt again and confirm leaving this time.
    fireEvent.click(cancelButton);
    expect(await screen.findByText('尚未儲存的變更')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '離開頁面' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/profile/1'));
  });

  it('leave dialog buttons send profile_edit_leave_stay / profile_edit_leave_confirm (X-Tracker #1038)', async () => {
    render(
      <EditProfileContainer
        pageUserId="1"
        initialTagCatalog={{} as unknown as TagCatalogsByBucket}
      />
    );
    const nameInput = await screen.findByPlaceholderText('請輸入姓名');
    fireEvent.change(nameInput, { target: { value: 'Jonas' } });
    await waitFor(() => expect(nameInput).toHaveValue('Jonas'));
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    await screen.findByText('尚未儲存的變更');

    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '繼續編輯' })
      )
    ).toEqual({
      buttonId: 'profile_edit_leave_stay',
      feature: 'profile',
      location: 'profile_edit_leave_dialog',
    });
    expect(
      getAnalyticsClickPayloadFromElement(
        screen.getByRole('button', { name: '離開頁面' })
      )
    ).toEqual({
      buttonId: 'profile_edit_leave_confirm',
      feature: 'profile',
      location: 'profile_edit_leave_dialog',
    });
  });

  it('asks before leaving the first-time mentor wizard via 上一步 on step 1 with the 離開資料建立 dialog, and keeps the data on 繼續填寫 (#992 / #1022)', async () => {
    mockSearchParamsGet.mockImplementation((key: string) =>
      key === MENTOR_ONBOARDING_KEY ? 'true' : null
    );
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        user_id: 1,
        name: '',
        is_mentor: false,
      } as unknown as MentorProfileVO,
      error: null,
    });

    render(
      <EditProfileContainer
        pageUserId="1"
        initialTagCatalog={{} as unknown as TagCatalogsByBucket}
      />
    );

    // The wizard is lazy-loaded; wait for step 1.
    expect(
      await screen.findByRole('heading', { level: 2, name: '歡迎註冊成為導師' })
    ).toBeInTheDocument();
    const nameInput = screen.getByPlaceholderText('請輸入姓名');
    fireEvent.change(nameInput, { target: { value: 'Jonas' } });
    await waitFor(() => expect(nameInput).toHaveValue('Jonas'));

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await screen.findByText('離開資料建立')).toBeInTheDocument();
    expect(screen.queryByText('尚未儲存的變更')).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    // X-Tracker #1038: the profile-edit click ids belong to the regular
    // editor only; the wizard renders none of them.
    expect(
      document.querySelector('[data-analytics-click^="profile_edit_"]')
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '繼續填寫' }));
    await waitFor(() =>
      expect(screen.queryByText('離開資料建立')).not.toBeInTheDocument()
    );
    expect(
      screen.getByRole('heading', { level: 2, name: '歡迎註冊成為導師' })
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('Jonas');

    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await screen.findByText('離開資料建立')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '離開' }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/profile/1'));
  });

  describe('first-time mentor wizard leave prompt and draft (#1022)', () => {
    const renderMentorWizard = () => {
      mockSearchParamsGet.mockImplementation((key: string) =>
        key === MENTOR_ONBOARDING_KEY ? 'true' : null
      );
      mockUseUserProfileDto.mockReturnValue({
        userDto: {
          user_id: 1,
          name: '',
          is_mentor: false,
        } as unknown as MentorProfileVO,
        error: null,
      });
      return render(
        <>
          <a
            href="/mentors"
            onClick={(event) => {
              event.preventDefault();
              mockPush(event.currentTarget.getAttribute('href'));
            }}
          >
            尋找導師
          </a>
          <EditProfileContainer
            pageUserId="1"
            initialTagCatalog={{} as unknown as TagCatalogsByBucket}
          />
        </>
      );
    };

    beforeEach(() => {
      window.history.pushState({}, '', '/profile/1/edit');
      window.localStorage.clear();
      resumeOnboardingDraftSaving(1, 'mentor');
    });

    it('replaces the unsaved-changes dialog: a header link asks 離開資料建立 on step 1 even when nothing was typed, and 離開 follows the link', async () => {
      renderMentorWizard();
      await screen.findByRole('heading', {
        level: 2,
        name: '歡迎註冊成為導師',
      });

      fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));

      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent('離開資料建立');
      expect(dialog).toHaveTextContent('已填寫的資料會保留');
      expect(screen.queryByText('尚未儲存的變更')).not.toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: '離開' }));
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith('/mentors');
    });

    it('keys the draft by the logged-in user id and never reads another id from the URL (PII)', async () => {
      // A draft of user 99 exists in this browser; the URL (and session) say 1.
      resumeOnboardingDraftSaving(99, 'mentor');
      saveOnboardingDraft(99, 'mentor', {
        step: 2,
        values: { name: 'Someone Else' },
      });
      const getItem = vi.spyOn(Storage.prototype, 'getItem');
      const first = renderMentorWizard();
      const nameInput = await screen.findByPlaceholderText('請輸入姓名');

      expect(
        screen.queryByRole('button', { name: '繼續上次填寫' })
      ).not.toBeInTheDocument();
      fireEvent.change(nameInput, { target: { value: 'Jonas' } });
      first.unmount();

      expect(loadOnboardingDraft(1, 'mentor')?.values.name).toBe('Jonas');
      expect(
        getItem.mock.calls.filter(([key]) => String(key).includes(':99:'))
      ).toHaveLength(0);
      getItem.mockRestore();
    });

    it("viewing someone else's id (session is another user) never reads or writes any draft, but the leave prompt still shows", async () => {
      mockSessionState.data = { user: { id: '2' } };
      resumeOnboardingDraftSaving(1, 'mentor');
      resumeOnboardingDraftSaving(2, 'mentor');
      saveOnboardingDraft(1, 'mentor', {
        step: 2,
        values: { name: 'Owner of page 1' },
      });
      saveOnboardingDraft(2, 'mentor', {
        step: 1,
        values: { name: 'Session user 2' },
      });
      const getItem = vi.spyOn(Storage.prototype, 'getItem');
      const setItem = vi.spyOn(Storage.prototype, 'setItem');

      const view = renderMentorWizard();
      const nameInput = await screen.findByPlaceholderText('請輸入姓名');
      expect(
        screen.queryByRole('button', { name: '繼續上次填寫' })
      ).not.toBeInTheDocument();
      fireEvent.change(nameInput, { target: { value: 'Typed anyway' } });
      fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));
      expect(await screen.findByRole('dialog')).toHaveTextContent(
        '離開資料建立'
      );
      view.unmount();

      expect(
        getItem.mock.calls.filter(([key]) => String(key).includes('onboarding'))
      ).toHaveLength(0);
      expect(
        setItem.mock.calls.filter(([key]) => String(key).includes('onboarding'))
      ).toHaveLength(0);
      expect(loadOnboardingDraft(1, 'mentor')?.values.name).toBe(
        'Owner of page 1'
      );
      expect(loadOnboardingDraft(2, 'mentor')?.values.name).toBe(
        'Session user 2'
      );
      getItem.mockRestore();
      setItem.mockRestore();
    });

    it('reads and writes no draft before the session has loaded', async () => {
      mockSessionState.data = null;
      saveOnboardingDraft(1, 'mentor', { step: 2, values: { name: 'Saved' } });
      const setItem = vi.spyOn(Storage.prototype, 'setItem');

      const view = renderMentorWizard();
      const nameInput = await screen.findByPlaceholderText('請輸入姓名');
      expect(
        screen.queryByRole('button', { name: '繼續上次填寫' })
      ).not.toBeInTheDocument();
      fireEvent.change(nameInput, { target: { value: 'Typed' } });
      view.unmount();

      expect(
        setItem.mock.calls.filter(([key]) => String(key).includes('onboarding'))
      ).toHaveLength(0);
      expect(loadOnboardingDraft(1, 'mentor')?.values.name).toBe('Saved');
      setItem.mockRestore();
    });

    it('registers no beforeunload prompt even when the form is dirty', async () => {
      const add = vi.spyOn(window, 'addEventListener');
      renderMentorWizard();
      const nameInput = await screen.findByPlaceholderText('請輸入姓名');
      fireEvent.change(nameInput, { target: { value: 'Jonas' } });
      await waitFor(() => expect(nameInput).toHaveValue('Jonas'));
      expect(add.mock.calls.map(([type]) => type)).not.toContain(
        'beforeunload'
      );
      add.mockRestore();
    });

    it('saves what was typed for this user as a mentor draft, and 繼續上次填寫 brings it back after a reload', async () => {
      const first = renderMentorWizard();
      const nameInput = await screen.findByPlaceholderText('請輸入姓名');
      fireEvent.change(nameInput, { target: { value: 'Jonas' } });
      first.unmount();

      expect(loadOnboardingDraft(1, 'mentor')).toMatchObject({
        step: 0,
        values: { name: 'Jonas' },
      });
      expect(loadOnboardingDraft(1, 'mentee')).toBeNull();
      expect(loadOnboardingDraft(2, 'mentor')).toBeNull();

      // "Reload": a fresh page that hydrates from the server profile.
      renderMentorWizard();
      const freshName = await screen.findByPlaceholderText('請輸入姓名');
      expect(freshName).toHaveValue('');
      fireEvent.click(
        await screen.findByRole('button', { name: '繼續上次填寫' })
      );
      await waitFor(() =>
        expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('Jonas')
      );
      expect(
        screen.queryByRole('button', { name: '繼續上次填寫' })
      ).not.toBeInTheDocument();
    });
  });

  it('keeps the unsaved-changes dialog for editing an existing profile (header link, dirty form) (#1022)', async () => {
    window.history.pushState({}, '', '/profile/1/edit');
    render(
      <>
        <a href="/mentors">尋找導師</a>
        <EditProfileContainer
          pageUserId="1"
          initialTagCatalog={{} as unknown as TagCatalogsByBucket}
        />
      </>
    );
    const nameInput = await screen.findByPlaceholderText('請輸入姓名');

    // Nothing typed yet: the link is not intercepted.
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.change(nameInput, { target: { value: 'Jonas' } });
    await waitFor(() => expect(nameInput).toHaveValue('Jonas'));
    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));

    expect(await screen.findByText('尚未儲存的變更')).toBeInTheDocument();
    expect(screen.queryByText('離開資料建立')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '繼續編輯' })).toBeVisible();
    expect(screen.getByRole('button', { name: '離開頁面' })).toBeVisible();
  });

  it('scrolls to #name and blocks navigation when Mentee submits with empty name (#959)', async () => {
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        user_id: 1,
        name: '陳小華',
        is_mentor: false,
        want_position: [],
        want_skill: [],
        want_topic: [],
      } as unknown as MentorProfileVO,
      error: null,
    });

    const scrolledIds: string[] = [];
    Element.prototype.scrollIntoView = function (this: HTMLElement) {
      if (this.id) scrolledIds.push(this.id);
    };

    try {
      const { container } = render(
        <EditProfileContainer
          pageUserId="1"
          initialTagCatalog={{} as unknown as TagCatalogsByBucket}
        />
      );

      const nameInput = await screen.findByPlaceholderText('請輸入姓名');
      fireEvent.change(nameInput, { target: { value: '' } });

      fireEvent.submit(container.querySelector('form')!);

      await waitFor(() => {
        expect(scrolledIds).toContain('name');
      });

      fireEvent.click(screen.getByRole('button', { name: '取消' }));
      expect(await screen.findByText('尚未儲存的變更')).toBeInTheDocument();
    } finally {
      delete (Element.prototype as unknown as Record<string, unknown>)
        .scrollIntoView;
    }
  });
});
