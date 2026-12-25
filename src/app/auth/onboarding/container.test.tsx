import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useSession } from 'next-auth/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string | { src: string }; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === 'string' ? src : src.src} alt={alt} />
  ),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next-auth/react', () => ({
  useSession: vi.fn(),
}));
vi.mock('@/lib/analytics', () => ({
  trackButtonClick: vi.fn(),
  trackEvent: vi.fn(),
  trackFormValidationFailed: vi.fn(),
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
    clearStaged: vi.fn(),
  }),
}));
vi.mock('@/hooks/user/country/useLocations', () => ({
  default: () => ({ locations: [{ value: 'TWN', text: '台灣' }] }),
}));
vi.mock('@/hooks/user/tags/useTagCatalog', () => ({
  default: () => ({
    industry: [],
    have_topic: [],
    have_skill: [],
    want_position: [
      {
        subject_group: 'software',
        subject: '軟體與資料',
        subjects: [{ subject_group: 'fe', subject: '前端工程師' }],
      },
    ],
    want_skill: [],
    want_topic: [],
  }),
}));
vi.mock('@/components/profile/edit/AvatarSection', () => ({
  AvatarSection: () => <div data-testid="avatar-section" />,
}));
vi.mock('@/components/profile/edit/Fields', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/components/profile/edit/Fields')>();
  return {
    ...actual,
    SelectField: ({ name }: { name: string }) => (
      <div data-testid={`select-${name}`} />
    ),
    ComboboxField: ({ name }: { name: string }) => (
      <div data-testid={`combobox-${name}`} />
    ),
  };
});

import { Footer } from '@/components/layout/Footer';
import { ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS } from '@/hooks/user/onboarding/useOnboardingDraft';
import {
  loadOnboardingDraft,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import type { TagCatalogsByBucket } from '@/types/tagCatalog';

import OnboardingContainer from './container';

const mockUseSession = vi.mocked(useSession);

function signInAs(id: string | undefined) {
  mockUseSession.mockReturnValue({
    data: id ? { user: { id, name: '', avatar: '' } } : null,
    status: id ? 'authenticated' : 'unauthenticated',
    update: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
}

function renderPage() {
  return render(
    <>
      <a href="/mentors" onClick={(event) => event.preventDefault()}>
        尋找導師
      </a>
      <OnboardingContainer
        initialTagCatalog={{} as unknown as TagCatalogsByBucket}
      />
    </>
  );
}

describe('Mentee onboarding page: leave prompt and draft (#1022)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/auth/onboarding');
    window.localStorage.clear();
    for (const id of [12, 13]) resumeOnboardingDraftSaving(id, 'mentee');
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('asks 離開資料建立 for a header link on step 1, nothing typed', async () => {
    signInAs('12');
    renderPage();
    await screen.findByRole('heading', { level: 2, name: '個人資料' });

    fireEvent.click(screen.getByRole('link', { name: '尋找導師' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent('離開資料建立');
  });

  it("restores this user's draft (values and step) from 繼續上次填寫", async () => {
    saveOnboardingDraft(12, 'mentee', {
      step: 1,
      values: { name: '陳大明', location: 'TWN' },
    });
    signInAs('12');
    renderPage();

    fireEvent.click(
      await screen.findByRole('button', { name: '繼續上次填寫' })
    );

    expect(
      await screen.findByRole('heading', { level: 2, name: '職涯背景' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '上一步' }));
    expect(await screen.findByPlaceholderText('請輸入姓名')).toHaveValue(
      '陳大明'
    );
  });

  it("does not show another account's draft", async () => {
    saveOnboardingDraft(12, 'mentee', { step: 1, values: { name: 'Other' } });
    signInAs('13');
    renderPage();
    await screen.findByRole('heading', { level: 2, name: '個人資料' });
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();
  });

  it('waits for the session: no resume link until the user is known, then the draft is offered', async () => {
    saveOnboardingDraft(12, 'mentee', { step: 1, values: { name: 'Mine' } });
    signInAs(undefined);
    const { rerender } = renderPage();
    await screen.findByRole('heading', { level: 2, name: '個人資料' });
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();

    signInAs('12');
    rerender(
      <>
        <a href="/mentors" onClick={(event) => event.preventDefault()}>
          尋找導師
        </a>
        <OnboardingContainer
          initialTagCatalog={{} as unknown as TagCatalogsByBucket}
        />
      </>
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '繼續上次填寫' })).toBeVisible()
    );
    expect(loadOnboardingDraft(12, 'mentee')).toMatchObject({
      values: { name: 'Mine' },
    });
  });

  // Text typed before React takes over the server-rendered input is wiped and
  // then replaced by the account name (#1067): do not accept typing until then.
  it('keeps the name field read-only while the session loads, then keeps what the user types', async () => {
    mockUseSession.mockReturnValue({
      data: null,
      status: 'loading',
      update: vi.fn(),
    } as unknown as ReturnType<typeof useSession>);
    const { rerender } = renderPage();
    expect(await screen.findByPlaceholderText('請輸入姓名')).toHaveAttribute(
      'readonly'
    );

    mockUseSession.mockReturnValue({
      data: { user: { id: '12', name: 'Account Name', avatar: '' } },
      status: 'authenticated',
      update: vi.fn(),
    } as unknown as ReturnType<typeof useSession>);
    const again = () =>
      rerender(
        <OnboardingContainer
          initialTagCatalog={{} as unknown as TagCatalogsByBucket}
        />
      );
    again();
    const input = await screen.findByPlaceholderText('請輸入姓名');
    await waitFor(() => expect(input).toHaveValue('Account Name'));
    expect(input).not.toHaveAttribute('readonly');

    fireEvent.change(input, { target: { value: '草稿測試員' } });
    again();
    expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('草稿測試員');
  });

  // next-auth reports `loading` again while `update()` runs (the background
  // backfill of a missing name / avatar), with the session still there: the
  // field must not lock again and drop what is being typed (#1067).
  it('keeps the name field editable while a known session is being updated', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: '12', name: 'Account Name', avatar: '' } },
      status: 'loading',
      update: vi.fn(),
    } as unknown as ReturnType<typeof useSession>);
    renderPage();
    expect(
      await screen.findByPlaceholderText('請輸入姓名')
    ).not.toHaveAttribute('readonly');
  });

  // The site footer is back on this page (#1067): its links leave the wizard.
  it('asks 離開資料建立 for an internal footer link, and lets an external one open its new tab', async () => {
    signInAs('12');
    render(
      <>
        <OnboardingContainer
          initialTagCatalog={{} as unknown as TagCatalogsByBucket}
        />
        <Footer />
      </>
    );
    await screen.findByRole('heading', { level: 2, name: '個人資料' });

    const external = screen.getByRole('link', { name: 'XChange Website' });
    external.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(external);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: '隱私權政策' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('離開資料建立');
  });

  describe('session switches directly from one account to another on the same page', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function renderAgain(rerender: ReturnType<typeof renderPage>['rerender']) {
      rerender(
        <>
          <a href="/mentors" onClick={(event) => event.preventDefault()}>
            尋找導師
          </a>
          <OnboardingContainer
            initialTagCatalog={{} as unknown as TagCatalogsByBucket}
          />
        </>
      );
    }

    it("keeps the new account's own draft and still offers 繼續上次填寫 after the first account typed", async () => {
      saveOnboardingDraft(13, 'mentee', {
        step: 1,
        values: { name: 'B 的草稿', location: 'TWN' },
      });
      const storedB = JSON.stringify(loadOnboardingDraft(13, 'mentee'));

      signInAs('12');
      const { rerender } = renderPage();
      fireEvent.change(await screen.findByPlaceholderText('請輸入姓名'), {
        target: { value: 'A 打的字' },
      });

      signInAs('13');
      renderAgain(rerender);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(
          ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5
        );
      });

      expect(JSON.stringify(loadOnboardingDraft(13, 'mentee'))).toBe(storedB);
      expect(
        screen.getByRole('button', { name: '繼續上次填寫' })
      ).toBeVisible();
      expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('');
      // What A typed stays A's own.
      expect(loadOnboardingDraft(12, 'mentee')?.values.name).toBe('A 打的字');
    });

    it("saves what the new account types under the new account's key only", async () => {
      signInAs('12');
      const { rerender } = renderPage();
      fireEvent.change(await screen.findByPlaceholderText('請輸入姓名'), {
        target: { value: 'A 打的字' },
      });

      signInAs('13');
      renderAgain(rerender);
      fireEvent.change(await screen.findByPlaceholderText('請輸入姓名'), {
        target: { value: 'B 打的字' },
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(
          ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5
        );
      });

      expect(loadOnboardingDraft(13, 'mentee')?.values.name).toBe('B 打的字');
      expect(loadOnboardingDraft(12, 'mentee')?.values.name).toBe('A 打的字');
    });

    it('a refreshed session of the same account keeps what was typed and the page state', async () => {
      signInAs('12');
      const { rerender } = renderPage();
      fireEvent.change(await screen.findByPlaceholderText('請輸入姓名'), {
        target: { value: '還在打' },
      });

      signInAs('12');
      renderAgain(rerender);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(
          ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5
        );
      });

      expect(screen.getByPlaceholderText('請輸入姓名')).toHaveValue('還在打');
      expect(loadOnboardingDraft(12, 'mentee')?.values.name).toBe('還在打');
    });
  });
});
