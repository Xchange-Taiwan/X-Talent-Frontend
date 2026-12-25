import { act, renderHook } from '@testing-library/react';
import { fromPartial } from '@total-typescript/shoehorn';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '@/components/ui/use-toast';
import { trackEvent } from '@/lib/analytics';
import type { ResolvedIdentity } from '@/lib/auth/sessionHint';
import {
  favoriteMentorsReadModel,
  getPendingFavoriteMentorId,
  resetFavoriteMentorsReadModel,
} from '@/lib/favorites';
import type { MentorType } from '@/types/mentor';

import {
  FAVORITE_MENTOR_ADDED_TOAST_MESSAGE,
  FAVORITE_MENTOR_ERROR_TOAST_MESSAGE,
  FAVORITE_MENTOR_REMOVED_TOAST_MESSAGE,
  useFavoriteMentor,
} from './useFavoriteMentor';

const pushMock = vi.fn();
let currentIdentity: ResolvedIdentity = fromPartial<ResolvedIdentity>({
  state: 'confirmed-guest',
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
}));

vi.mock('@/lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({
  isFavoritesEnabled: () => true,
}));

vi.mock('@/hooks/user/auth/useResolvedIdentity', () => ({
  useResolvedIdentity: () => currentIdentity,
}));

describe('useFavoriteMentor (#941)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetFavoriteMentorsReadModel();
    vi.clearAllMocks();
    currentIdentity = fromPartial<ResolvedIdentity>({
      state: 'confirmed-guest',
    });
  });

  it('delegates guest bookmark click to store (saving pending ID + emitting auth_gate_triggered once) and navigates to signInUrl', async () => {
    const { result } = renderHook(() =>
      useFavoriteMentor({ mentorId: 7488864558908473, feature: 'mentor_pool' })
    );

    await act(async () => {
      await result.current.handleToggleFavorite();
    });

    expect(getPendingFavoriteMentorId()).toBe(7488864558908473);
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith({
      name: 'auth_gate_triggered',
      feature: 'favorites',
      metadata: {
        gate_feature: 'favorites',
        trigger_type: 'click_cta',
        mentor_id: 7488864558908473,
      },
    });
    expect(pushMock).toHaveBeenCalledWith(
      '/auth/signin?callbackUrl=%2Fprofile%2F7488864558908473'
    );
  });

  it('subscribes directly to singleton MentorBookmarkState for authenticated members, blocks self & hint-only toggles, and updates optimistically', async () => {
    let resolveAdd!: () => void;
    const addFavoriteMentor = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        })
    );
    favoriteMentorsReadModel.setTransport({
      fetchFavoriteMentors: vi.fn().mockResolvedValue([]),
      addFavoriteMentor,
      removeFavoriteMentor: vi.fn().mockResolvedValue(undefined),
    });

    // hint-only identity suppresses premature guest redirect or mutation
    currentIdentity = fromPartial<ResolvedIdentity>({ state: 'hint-only' });
    const { result: hintRes } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );
    expect(hintRes.current.isIdentityUnresolved).toBe(true);
    await act(async () => {
      await hintRes.current.handleToggleFavorite();
    });
    expect(addFavoriteMentor).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();

    // self-profile reports isSelf: true and no-ops toggle
    currentIdentity = fromPartial<ResolvedIdentity>({
      state: 'confirmed-member',
      userId: '101',
    });
    const { result: selfRes } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );
    expect(selfRes.current.isSelf).toBe(true);
    expect(selfRes.current.isFavorited).toBe(false);
    await act(async () => {
      await selfRes.current.handleToggleFavorite();
    });
    expect(addFavoriteMentor).not.toHaveBeenCalled();

    // confirmed-member transitions idle -> pending+favorited -> settled favorited
    currentIdentity = fromPartial<ResolvedIdentity>({
      state: 'confirmed-member',
      userId: '999',
    });
    favoriteMentorsReadModel.seed('999', []);
    const snapshot = fromPartial<MentorType>({
      user_id: 101,
      name: 'Mentor 101',
    });
    const { result: memberRes } = renderHook(() =>
      useFavoriteMentor({
        mentorId: 101,
        mentorSnapshot: snapshot,
        feature: 'profile',
      })
    );

    expect(memberRes.current.isFavorited).toBe(false);
    expect(memberRes.current.isPending).toBe(false);

    let toggleDone!: Promise<void>;
    act(() => {
      toggleDone = memberRes.current.handleToggleFavorite();
    });

    expect(memberRes.current.isFavorited).toBe(true);
    expect(memberRes.current.isPending).toBe(true);

    await act(async () => {
      resolveAdd();
      await toggleDone;
    });

    expect(memberRes.current.isFavorited).toBe(true);
    expect(memberRes.current.isPending).toBe(false);
    expect(trackEvent).toHaveBeenCalledWith({
      name: 'mentor_bookmark_toggle',
      feature: 'profile',
      metadata: {
        mentor_id: 101,
        action: 'add',
      },
    });
  });
});

describe('useFavoriteMentor success toasts (#1061)', () => {
  const addFavoriteMentor = vi.fn<() => Promise<void>>();
  const removeFavoriteMentor = vi.fn<() => Promise<void>>();

  beforeEach(() => {
    window.localStorage.clear();
    resetFavoriteMentorsReadModel();
    vi.clearAllMocks();
    addFavoriteMentor.mockResolvedValue(undefined);
    removeFavoriteMentor.mockResolvedValue(undefined);
    currentIdentity = fromPartial<ResolvedIdentity>({
      state: 'confirmed-member',
      userId: '999',
    });
    favoriteMentorsReadModel.setTransport({
      fetchFavoriteMentors: vi.fn().mockResolvedValue([]),
      addFavoriteMentor,
      removeFavoriteMentor,
    });
    favoriteMentorsReadModel.seed('999', []);
  });

  it('shows the success toast exactly once when a favorite succeeds', async () => {
    const { result } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );

    await act(async () => {
      await result.current.handleToggleFavorite();
    });

    expect(addFavoriteMentor).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      variant: 'success',
      title: FAVORITE_MENTOR_ADDED_TOAST_MESSAGE,
    });
    expect(FAVORITE_MENTOR_ADDED_TOAST_MESSAGE).toBe('已收藏導師');
  });

  it('shows the 已取消收藏 toast exactly once when an unfavorite succeeds', async () => {
    favoriteMentorsReadModel.seed('999', [101]);
    const { result } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );
    expect(result.current.isFavorited).toBe(true);

    await act(async () => {
      await result.current.handleToggleFavorite();
    });

    expect(removeFavoriteMentor).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      variant: 'success',
      title: FAVORITE_MENTOR_REMOVED_TOAST_MESSAGE,
    });
    expect(FAVORITE_MENTOR_REMOVED_TOAST_MESSAGE).toBe('已取消收藏');
  });

  it('shows only the existing error toast, never a success toast, when favoriting fails', async () => {
    addFavoriteMentor.mockRejectedValueOnce(new Error('500'));
    const { result } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );

    await act(async () => {
      await result.current.handleToggleFavorite();
    });

    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: FAVORITE_MENTOR_ERROR_TOAST_MESSAGE,
    });
  });

  it('shows only the existing error toast, never a success toast, when unfavoriting fails', async () => {
    favoriteMentorsReadModel.seed('999', [101]);
    removeFavoriteMentor.mockRejectedValueOnce(new Error('500'));
    const { result } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );

    await act(async () => {
      await result.current.handleToggleFavorite();
    });

    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: FAVORITE_MENTOR_ERROR_TOAST_MESSAGE,
    });
  });

  it('shows no toast for a guest redirect, a self profile, or a hint-only identity', async () => {
    currentIdentity = fromPartial<ResolvedIdentity>({
      state: 'confirmed-guest',
    });
    const { result: guest } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );
    await act(async () => {
      await guest.current.handleToggleFavorite();
    });

    currentIdentity = fromPartial<ResolvedIdentity>({
      state: 'confirmed-member',
      userId: '101',
    });
    const { result: self } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );
    await act(async () => {
      await self.current.handleToggleFavorite();
    });

    currentIdentity = fromPartial<ResolvedIdentity>({ state: 'hint-only' });
    const { result: hint } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );
    await act(async () => {
      await hint.current.handleToggleFavorite();
    });

    expect(toast).not.toHaveBeenCalled();
  });

  it('a second click while the first is still in flight adds no extra toast', async () => {
    let resolveAdd!: () => void;
    addFavoriteMentor.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        })
    );
    const { result } = renderHook(() =>
      useFavoriteMentor({ mentorId: 101, feature: 'profile' })
    );

    let first!: Promise<void>;
    act(() => {
      first = result.current.handleToggleFavorite();
    });
    await act(async () => {
      await result.current.handleToggleFavorite();
    });
    await act(async () => {
      resolveAdd();
      await first;
    });

    expect(addFavoriteMentor).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledTimes(1);
  });
});
