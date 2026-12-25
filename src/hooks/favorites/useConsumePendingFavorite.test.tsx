import { render, screen, waitFor } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import avatarImage from '@/assets/default-avatar.png';
import { Toaster } from '@/components/ui/toaster';
import * as useToastModule from '@/components/ui/use-toast';
import { clearToasts } from '@/components/ui/use-toast';
import type { UserType } from '@/hooks/user/user-data/useUserData';
import * as analyticsModule from '@/lib/analytics';
import {
  favoriteMentorsReadModel,
  type FavoriteMentorsTransport,
  getPendingFavoriteMentorId,
  resetFavoriteMentorsReadModel,
  savePendingFavoriteMentor,
} from '@/lib/favorites';
import type { MentorType } from '@/types/mentor';

import {
  FAVORITE_SELF_BLOCKED_TOAST_MESSAGE,
  useConsumePendingFavorite,
  type UseConsumePendingFavoriteOptions,
} from './useConsumePendingFavorite';
import {
  FAVORITE_MENTOR_ADDED_TOAST_MESSAGE,
  FAVORITE_MENTOR_ERROR_TOAST_MESSAGE,
} from './useFavoriteMentor';

function buildMentorUserData(overrides: Partial<UserType> = {}): UserType {
  return fromPartial<UserType>({
    user_id: 101,
    name: 'Zahra Mirzakhani',
    avatar: '',
    job_title: 'Senior UX Designer',
    company: 'CreativeUX',
    is_mentor: true,
    want_position: [],
    want_skill: [],
    want_topic: [],
    have_skill: [{ subject_group: 'UX', subject: '產品設計' }],
    have_topic: [{ subject_group: 'CAREER', subject: '職涯規劃' }],
    ...overrides,
  });
}

function Harness(props: UseConsumePendingFavoriteOptions) {
  useConsumePendingFavorite(props);
  return <Toaster />;
}

describe('useConsumePendingFavorite', () => {
  const fetchMock = vi.fn<FavoriteMentorsTransport['fetchFavoriteMentors']>();
  const addMock = vi.fn<FavoriteMentorsTransport['addFavoriteMentor']>();
  const removeMock = vi.fn<FavoriteMentorsTransport['removeFavoriteMentor']>();

  beforeEach(() => {
    window.localStorage.clear();
    clearToasts();
    resetFavoriteMentorsReadModel();
    vi.clearAllMocks();
    fetchMock.mockResolvedValue([]);
    addMock.mockResolvedValue(undefined);
    removeMock.mockResolvedValue(undefined);
    favoriteMentorsReadModel.setTransport({
      fetchFavoriteMentors: fetchMock,
      addFavoriteMentor: addMock,
      removeFavoriteMentor: removeMock,
    });
  });

  it('waits until loginUserId is confirmed and userLoading is false before consuming pending favorite', async () => {
    const trackEventSpy = vi.spyOn(analyticsModule, 'trackEvent');
    savePendingFavoriteMentor(101);
    const mentorData = buildMentorUserData({ user_id: 101 });

    const { rerender } = render(
      <Harness
        pageUserId="101"
        loginUserId=""
        userData={mentorData}
        userLoading={false}
      />
    );

    expect(getPendingFavoriteMentorId()).toBe(101);
    expect(addMock).not.toHaveBeenCalled();

    rerender(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={null}
        userLoading={true}
      />
    );

    expect(getPendingFavoriteMentorId()).toBe(101);
    expect(addMock).not.toHaveBeenCalled();

    rerender(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={mentorData}
        userLoading={false}
      />
    );

    await waitFor(() => {
      expect(addMock).toHaveBeenCalledTimes(1);
    });
    expect(addMock).toHaveBeenCalledWith('999', 101, expect.any(AbortSignal));
    await waitFor(() => {
      expect(
        favoriteMentorsReadModel.getMentorState('999', 101).isFavorited
      ).toBe(true);
    });
    expect(getPendingFavoriteMentorId()).toBeNull();
    await waitFor(() => {
      expect(trackEventSpy).toHaveBeenCalledWith({
        name: 'mentor_bookmark_toggle',
        feature: 'profile',
        metadata: {
          mentor_id: 101,
          action: 'add',
        },
      });
    });
  });

  it('blocks self-favorite without calling API and displays destructive toast "無法收藏自己"', async () => {
    savePendingFavoriteMentor(101);
    const mentorData = buildMentorUserData({ user_id: 101 });

    render(
      <Harness
        pageUserId="101"
        loginUserId="101"
        userData={mentorData}
        userLoading={false}
      />
    );

    expect(
      await screen.findByText(FAVORITE_SELF_BLOCKED_TOAST_MESSAGE)
    ).toBeVisible();
    expect(addMock).not.toHaveBeenCalled();
    expect(
      favoriteMentorsReadModel.getMentorState('101', 101).isFavorited
    ).toBe(false);
    expect(getPendingFavoriteMentorId()).toBeNull();
  });

  it('rolls back favorite state, preserves pending storage on unconfirmed failure, and shows destructive error toast when auto-favorite API fails (#908)', async () => {
    savePendingFavoriteMentor(101);
    addMock.mockRejectedValueOnce(new Error('500 Server Error'));
    const mentorData = buildMentorUserData({ user_id: 101 });

    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={mentorData}
        userLoading={false}
      />
    );

    expect(
      await screen.findByText(FAVORITE_MENTOR_ERROR_TOAST_MESSAGE)
    ).toBeVisible();
    expect(
      favoriteMentorsReadModel.getMentorState('999', 101).isFavorited
    ).toBe(false);
    expect(getPendingFavoriteMentorId()).toBe(101);
  });

  it('preserves pending favorite when userData is null or belongs to another user_id until matching mentor data arrives', async () => {
    savePendingFavoriteMentor(101);
    const staleMentorData = buildMentorUserData({ user_id: 202 });
    const targetMentorData = buildMentorUserData({ user_id: 101 });

    const { rerender } = render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={staleMentorData}
        userLoading={false}
      />
    );

    expect(getPendingFavoriteMentorId()).toBe(101);
    expect(addMock).not.toHaveBeenCalled();

    rerender(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={null}
        userLoading={false}
      />
    );

    expect(getPendingFavoriteMentorId()).toBe(101);
    expect(addMock).not.toHaveBeenCalled();

    rerender(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={targetMentorData}
        userLoading={false}
      />
    );

    await waitFor(() => {
      expect(addMock).toHaveBeenCalledTimes(1);
    });
    expect(addMock).toHaveBeenCalledWith('999', 101, expect.any(AbortSignal));
    await waitFor(() => {
      expect(getPendingFavoriteMentorId()).toBeNull();
    });
  });

  it('does not call addFavoriteMentor again when mentor is already favorited on the server', async () => {
    savePendingFavoriteMentor(101);
    const mentorData = buildMentorUserData({ user_id: 101 });
    fetchMock.mockResolvedValueOnce([
      {
        user_id: 101,
        name: 'Zahra Mirzakhani',
        avatar: '',
        job_title: 'Senior UX Designer',
        company: 'CreativeUX',
        years_of_experience: '',
        location: '',
        personal_statement: '',
        about: '',
        seniority_level: '',
        industry: null,
        want_position: [],
        want_skill: [],
        want_topic: [],
        have_skill: [],
        have_topic: [],
        updated_at: null,
        stats: null,
      },
    ]);

    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={mentorData}
        userLoading={false}
      />
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(addMock).not.toHaveBeenCalled();
    expect(
      favoriteMentorsReadModel.getMentorState('999', 101).isFavorited
    ).toBe(true);
    await waitFor(() => {
      expect(getPendingFavoriteMentorId()).toBeNull();
    });
  });

  it('suppresses failure toast when auto-favorite API rejects after logout or account switch', async () => {
    savePendingFavoriteMentor(101);
    let rejectPut!: (reason?: unknown) => void;
    addMock.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectPut = reject;
        })
    );
    const mentorData = buildMentorUserData({ user_id: 101 });

    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={mentorData}
        userLoading={false}
      />
    );

    await waitFor(() => {
      expect(addMock).toHaveBeenCalledTimes(1);
    });

    favoriteMentorsReadModel.clear();
    rejectPut(new Error('Aborted on logout'));

    await waitFor(() => {
      expect(
        favoriteMentorsReadModel.getMentorState('999', 101).isPending
      ).toBe(false);
    });

    expect(
      screen.queryByText(FAVORITE_MENTOR_ERROR_TOAST_MESSAGE)
    ).not.toBeInTheDocument();
  });

  it('clears pending favorite without calling addFavoriteMentor or showing toast when target profile has is_mentor: false', async () => {
    savePendingFavoriteMentor(101);
    const nonMentorData = buildMentorUserData({
      user_id: 101,
      is_mentor: false,
    });

    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={nonMentorData}
        userLoading={false}
      />
    );

    await waitFor(() => {
      expect(getPendingFavoriteMentorId()).toBeNull();
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(addMock).not.toHaveBeenCalled();
    expect(
      favoriteMentorsReadModel.getMentorState('999', 101).isFavorited
    ).toBe(false);
    expect(
      screen.queryByText(FAVORITE_SELF_BLOCKED_TOAST_MESSAGE)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(FAVORITE_MENTOR_ERROR_TOAST_MESSAGE)
    ).not.toBeInTheDocument();
  });

  it('calls addFavoriteMentor only once and preserves favorited state when wrapped in React.StrictMode', async () => {
    savePendingFavoriteMentor(101);
    const mentorData = buildMentorUserData({ user_id: 101 });

    render(
      <StrictMode>
        <Harness
          pageUserId="101"
          loginUserId="999"
          userData={mentorData}
          userLoading={false}
        />
      </StrictMode>
    );

    await waitFor(() => {
      expect(
        favoriteMentorsReadModel.getMentorState('999', 101).isFavorited
      ).toBe(true);
    });
    expect(addMock).toHaveBeenCalledTimes(1);
    expect(addMock).toHaveBeenCalledWith('999', 101, expect.any(AbortSignal));
    await waitFor(() => {
      expect(getPendingFavoriteMentorId()).toBeNull();
    });
  });

  it('stores normalized MentorType snapshot with fallback avatar and raw subject_group codes via normalizeMentorFromProfile (#896)', async () => {
    savePendingFavoriteMentor(303);
    const mentorData = buildMentorUserData({
      user_id: 303,
      name: 'Zahra Mirzakhani',
      avatar: '',
      job_title: 'Senior UX Designer',
      company: 'CreativeUX',
      about: 'Design systems mentor',
      updated_at: null,
    });

    render(
      <Harness
        pageUserId="303"
        loginUserId="999"
        userData={mentorData}
        userLoading={false}
      />
    );

    await waitFor(() => {
      expect(
        favoriteMentorsReadModel.getMentorState('999', 303).isFavorited
      ).toBe(true);
    });
    expect(
      favoriteMentorsReadModel.getSnapshot('999')?.mentors[0]
    ).toMatchObject({
      user_id: 303,
      name: 'Zahra Mirzakhani',
      avatar: avatarImage,
      job_title: 'Senior UX Designer',
      company: 'CreativeUX',
      about: 'Design systems mentor',
      have_skill: ['UX'],
      have_topic: ['CAREER'],
    });
  });
});

describe('useConsumePendingFavorite success toast (#1061)', () => {
  const fetchMock = vi.fn<FavoriteMentorsTransport['fetchFavoriteMentors']>();
  const addMock = vi.fn<FavoriteMentorsTransport['addFavoriteMentor']>();

  beforeEach(() => {
    window.localStorage.clear();
    clearToasts();
    resetFavoriteMentorsReadModel();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    fetchMock.mockResolvedValue([]);
    addMock.mockResolvedValue(undefined);
    favoriteMentorsReadModel.setTransport({
      fetchFavoriteMentors: fetchMock,
      addFavoriteMentor: addMock,
      removeFavoriteMentor: vi.fn().mockResolvedValue(undefined),
    });
  });

  function successToastCalls(spy: { mock: { calls: unknown[][] } }) {
    return spy.mock.calls.filter(
      ([options]) => (options as { variant?: string }).variant === 'success'
    );
  }

  it('shows the 已收藏導師 success toast once when the favorite completes automatically after login', async () => {
    const toastSpy = vi.spyOn(useToastModule, 'toast');
    savePendingFavoriteMentor(101);

    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={buildMentorUserData({ user_id: 101 })}
        userLoading={false}
      />
    );

    expect(
      await screen.findByText(FAVORITE_MENTOR_ADDED_TOAST_MESSAGE)
    ).toBeVisible();
    expect(addMock).toHaveBeenCalledTimes(1);
    expect(successToastCalls(toastSpy)).toHaveLength(1);
    expect(toastSpy).toHaveBeenCalledTimes(1);
  });

  it('still shows a single success toast under React.StrictMode and when userData re-renders mid-flight', async () => {
    const toastSpy = vi.spyOn(useToastModule, 'toast');
    savePendingFavoriteMentor(101);
    let resolveAdd!: () => void;
    addMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        })
    );
    const first = buildMentorUserData({ user_id: 101 });
    const second = buildMentorUserData({ user_id: 101 });

    const { rerender } = render(
      <StrictMode>
        <Harness
          pageUserId="101"
          loginUserId="999"
          userData={first}
          userLoading={false}
        />
      </StrictMode>
    );
    await waitFor(() => expect(addMock).toHaveBeenCalledTimes(1));

    // A fresh userData object re-runs the effect while the add is in flight.
    rerender(
      <StrictMode>
        <Harness
          pageUserId="101"
          loginUserId="999"
          userData={second}
          userLoading={false}
        />
      </StrictMode>
    );
    resolveAdd();

    expect(
      await screen.findByText(FAVORITE_MENTOR_ADDED_TOAST_MESSAGE)
    ).toBeVisible();
    await waitFor(() => expect(getPendingFavoriteMentorId()).toBeNull());
    expect(addMock).toHaveBeenCalledTimes(1);
    expect(successToastCalls(toastSpy)).toHaveLength(1);
  });

  it('shows only the error toast, no success toast, when the automatic favorite fails', async () => {
    const toastSpy = vi.spyOn(useToastModule, 'toast');
    savePendingFavoriteMentor(101);
    addMock.mockRejectedValueOnce(new Error('500 Server Error'));

    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={buildMentorUserData({ user_id: 101 })}
        userLoading={false}
      />
    );

    expect(
      await screen.findByText(FAVORITE_MENTOR_ERROR_TOAST_MESSAGE)
    ).toBeVisible();
    expect(successToastCalls(toastSpy)).toHaveLength(0);
    expect(toastSpy).toHaveBeenCalledTimes(1);
  });

  it('shows no toast when the mentor is already favorited, there is no pending favorite, or the page is not a mentor', async () => {
    const toastSpy = vi.spyOn(useToastModule, 'toast');

    // No pending favorite saved at all.
    const { unmount } = render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={buildMentorUserData({ user_id: 101 })}
        userLoading={false}
      />
    );
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
    unmount();

    // Pending, but the server already lists the mentor.
    savePendingFavoriteMentor(101);
    fetchMock.mockResolvedValueOnce([
      fromPartial<MentorType>({ user_id: 101, name: 'Zahra Mirzakhani' }),
    ]);
    render(
      <Harness
        pageUserId="101"
        loginUserId="999"
        userData={buildMentorUserData({ user_id: 101 })}
        userLoading={false}
      />
    );
    await waitFor(() => expect(getPendingFavoriteMentorId()).toBeNull());

    expect(addMock).not.toHaveBeenCalled();
    expect(toastSpy).not.toHaveBeenCalled();
  });
});
