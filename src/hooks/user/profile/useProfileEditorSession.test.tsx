import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', async () => {
  const { navigationMockFactory } = await import('@/test/mocks/navigation');
  return navigationMockFactory();
});

vi.mock('next-auth/react', async () => {
  const { nextAuthMockFactory } = await import('@/test/mocks/nextAuth');
  return nextAuthMockFactory();
});

const mockUseUserProfileDto = vi.fn();
vi.mock('@/hooks/user/user-data/useUserProfileDto', () => ({
  useUserProfileDto: (...args: unknown[]) => mockUseUserProfileDto(...args),
}));

const saveProfileMocks = vi.hoisted(() => ({
  realCommitProfileMutation: undefined as
    | typeof import('@/lib/profile/saveProfile').commitProfileMutation
    | undefined,
  mockCommitProfileMutation: vi.fn().mockResolvedValue({}),
}));
const mockCommitProfileMutation = saveProfileMocks.mockCommitProfileMutation;
vi.mock('@/lib/profile/saveProfile', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/lib/profile/saveProfile')>();
  saveProfileMocks.realCommitProfileMutation = actual.commitProfileMutation;
  return {
    ...actual,
    commitProfileMutation: (...args: unknown[]) =>
      saveProfileMocks.mockCommitProfileMutation(...args),
  };
});

const mockTrackFormValidationFailed = vi.fn();
vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackFormValidationFailed: (...args: unknown[]) =>
      mockTrackFormValidationFailed(...args),
  };
});

const mockToast = vi.fn();
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({ toast: mockToast, toasts: [], dismiss: vi.fn() }),
}));

const mockOnError = vi.fn();
const mockScrollToField = vi.fn();
vi.mock('./useFormErrorScroll', () => ({
  useFormErrorScroll: () => ({
    formRef: { current: null },
    onError: mockOnError,
    scrollToField: mockScrollToField,
  }),
}));

vi.mock('@/lib/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/apiClient')>();
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      getExternalBlob: vi.fn(),
      getUnwrapped: vi.fn().mockResolvedValue(null),
    },
  };
});

vi.mock('@/services/profile/updateAvatar', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/profile/updateAvatar')>();
  return {
    ...actual,
    updateAvatar: vi.fn(),
  };
});

import { apiClient } from '@/lib/apiClient';
import {
  loadOnboardingDraft,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import { LoggedError } from '@/lib/profile/saveProfile';
import { defaultValues, type ProfileFormValues } from '@/schemas/profileSchema';
import { updateAvatar } from '@/services/profile/updateAvatar';
import { mockUserDTO } from '@/test/fixtures/profile';
import { mockSession, mockUseSession } from '@/test/mocks/nextAuth';

import { useProfileEditorSession } from './useProfileEditorSession';

const mockUpdateAvatar = vi.mocked(updateAvatar);
const mockGetExternalBlob = vi.mocked(apiClient.getExternalBlob);

describe('useProfileEditorSession (#787 / #905)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSession.mockReturnValue({
      data: mockSession,
      status: 'authenticated',
      update: vi.fn(),
    });
    mockCommitProfileMutation.mockResolvedValue({});
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Initial Name',
        is_mentor: false,
      },
      error: null,
    });
  });

  it('hydrates the form once per pageUserId and preserves dirty form state during background SWR DTO revalidation', () => {
    const { result, rerender } = renderHook(
      ({ pageUserId }) =>
        useProfileEditorSession({
          pageUserId,
          isAuthorized: true,
          isMentorOnboarding: false,
        }),
      { initialProps: { pageUserId: '1' } }
    );

    expect(result.current.isHydrating).toBe(false);
    expect(result.current.form.getValues('name')).toBe('Initial Name');

    // User edits the name field locally (dirty form state)
    act(() => {
      result.current.form.setValue('name', 'Dirty Edited Name', {
        shouldDirty: true,
      });
    });
    expect(result.current.form.getValues('name')).toBe('Dirty Edited Name');

    // Background SWR revalidation delivers a new DTO object reference for the same user
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Background Refetched Name',
      },
      error: null,
    });
    rerender({ pageUserId: '1' });

    // Dirty form state must NOT be clobbered!
    expect(result.current.form.getValues('name')).toBe('Dirty Edited Name');

    // Switching to pageUserId '2' while SWR still returns user 1's stale DTO must NOT lock hydration
    rerender({ pageUserId: '2' });
    expect(result.current.isHydrating).toBe(true);

    // Once user 2's DTO arrives, hydration completes for pageUserId '2'
    mockUseUserProfileDto.mockReturnValue({
      userDto: { ...mockUserDTO, user_id: 2, name: 'Second User Name' },
      error: null,
    });
    rerender({ pageUserId: '2' });

    expect(result.current.isHydrating).toBe(false);
    expect(result.current.form.getValues('name')).toBe('Second User Name');
  });

  it('blocks submit and surfaces formState.errors when work_experiences or educations have start > end periods, and delegates to onSubmit once valid', async () => {
    const { result } = renderHook(() => {
      const session = useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      });
      void session.form.formState.errors;
      return session;
    });

    act(() => {
      result.current.form.reset({
        ...result.current.form.getValues(),
        name: 'Valid Name',
        location: 'TWN',
        years_of_experience: '1-3',
        want_position: ['frontend'],
        want_skill: ['react'],
        want_topic: ['career'],
        work_experiences: [
          {
            id: 0,
            job: 'Engineer',
            company: 'Acme',
            job_period_start: '2024',
            job_period_end: '2020',
            industry: 'tech',
            job_location: 'TWN',
            description: 'Building products',
            is_primary: true,
          },
        ],
      });
    });

    await act(async () => {
      await result.current.handleFormSubmit();
    });

    expect(mockOnError).toHaveBeenCalledWith(
      expect.objectContaining({
        work_experiences: expect.anything(),
      }),
      undefined
    );
    expect(
      result.current.form.formState.errors.work_experiences?.[0]?.job_period_end
        ?.message
    ).toBe('開始年份不可大於結束年份');
    expect(mockCommitProfileMutation).not.toHaveBeenCalled();

    mockOnError.mockClear();
    act(() => {
      result.current.form.setValue('work_experiences.0.job_period_end', '2024');
      result.current.form.setValue('educations', [
        {
          id: 0,
          subject: 'CS',
          school: '國立臺灣大學',
          education_period_start: '2025',
          education_period_end: '2021',
        },
      ]);
    });

    await act(async () => {
      await result.current.handleFormSubmit();
    });

    expect(mockOnError).toHaveBeenCalledWith(
      expect.objectContaining({
        educations: expect.anything(),
      }),
      undefined
    );
    expect(
      result.current.form.formState.errors.educations?.[0]?.education_period_end
        ?.message
    ).toBe('開始年份不可大於結束年份');
    expect(mockCommitProfileMutation).not.toHaveBeenCalled();

    mockOnError.mockClear();
    act(() => {
      result.current.form.setValue('educations.0.education_period_end', 'now');
    });

    await act(async () => {
      await result.current.handleFormSubmit();
    });

    expect(mockOnError).not.toHaveBeenCalled();
    expect(mockCommitProfileMutation).toHaveBeenCalledTimes(1);
  });

  it('automatically rolls back an unconsumed S3 avatar upload when the session unmounts', async () => {
    mockUpdateAvatar.mockResolvedValueOnce(
      'https://s3.amazonaws.com/bucket/new.png'
    );
    mockGetExternalBlob.mockResolvedValue(
      new Blob(['old-bytes'], { type: 'image/png' })
    );

    const { result, unmount } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      })
    );

    const file = new File(['new-bytes'], 'avatar.png', { type: 'image/png' });
    await act(async () => {
      result.current.handleAvatarFileChange(file);
      await Promise.resolve();
    });

    expect(mockUpdateAvatar).toHaveBeenCalledTimes(1);

    unmount();
    await act(async () => {
      await Promise.resolve();
    });

    expect(mockUpdateAvatar).toHaveBeenCalledTimes(2);
  });

  it('does not double-rollback when confirmLeave is invoked before unmount (#787)', async () => {
    mockUpdateAvatar.mockResolvedValueOnce(
      'https://s3.amazonaws.com/bucket/new.png'
    );
    mockGetExternalBlob.mockResolvedValue(
      new Blob(['old-bytes'], { type: 'image/png' })
    );

    const { result, unmount } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      })
    );

    const file = new File(['new-bytes'], 'avatar.png', { type: 'image/png' });
    await act(async () => {
      result.current.handleAvatarFileChange(file);
      await Promise.resolve();
    });

    expect(mockUpdateAvatar).toHaveBeenCalledTimes(1);

    await act(async () => {
      result.current.confirmLeave();
      await Promise.resolve();
    });

    expect(mockUpdateAvatar).toHaveBeenCalledTimes(2);

    unmount();
    await act(async () => {
      await Promise.resolve();
    });

    // Must remain 2 (1 initial upload + 1 rollback), never a 3rd duplicate rollback
    expect(mockUpdateAvatar).toHaveBeenCalledTimes(2);
  });

  it('forwards hydrated userDto, industryCatalog, and explicit pageUserId into commitProfileMutation (#889 / #905)', async () => {
    const industryCatalog = [
      { subject_group: 'finance', subject: '金融與銀行' },
    ];

    const { result } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
        industryCatalog,
      })
    );

    act(() => {
      result.current.form.reset({
        ...result.current.form.getValues(),
        name: 'Initial Name',
        location: 'TWN',
        years_of_experience: '1_3',
        want_position: ['frontend'],
        want_skill: ['react'],
        want_topic: ['career'],
      });
    });

    await act(async () => {
      await result.current.handleFormSubmit();
    });

    expect(mockCommitProfileMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'edit',
        currentDto: expect.objectContaining({
          user_id: 1,
          name: 'Initial Name',
        }),
      }),
      expect.objectContaining({
        pageUserId: '1',
        industryCatalog,
      }),
      expect.any(Object)
    );
  });

  it('tracks form_validation_failed with profile_edit vs mentor_onboarding formId without PII and forwards (errors, event) to onError (#950)', async () => {
    const { result: editHook } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      })
    );

    act(() => {
      editHook.current.form.setValue('name', '');
    });

    await act(async () => {
      await editHook.current.handleFormSubmit();
    });

    expect(mockTrackFormValidationFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'profile',
        formId: 'profile_edit',
        invalidKeys: expect.arrayContaining(['name']),
      })
    );
    expect(mockOnError).toHaveBeenCalledWith(
      expect.objectContaining({ name: expect.anything() }),
      undefined
    );

    mockTrackFormValidationFailed.mockClear();
    mockOnError.mockClear();

    const { result: mentorHook } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: true,
      })
    );

    act(() => {
      mentorHook.current.form.setValue('name', '');
    });

    await act(async () => {
      await mentorHook.current.handleFormSubmit();
    });

    expect(mockTrackFormValidationFailed).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'profile',
        formId: 'mentor_onboarding',
        invalidKeys: expect.arrayContaining(['name']),
      })
    );
    expect(
      JSON.stringify(mockTrackFormValidationFailed.mock.calls)
    ).not.toContain('Initial Name');
  });

  it('skips background S3 upload for invalid avatar files, selects preset avatar, and saves several positions with unbound skills/topics (#959 / #1000)', async () => {
    mockUpdateAvatar.mockResolvedValue('https://cdn.example.com/ok.jpg');
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Mentee User',
        is_mentor: false,
        want_position: ['uiux', 'fe'],
        want_skill: ['ux_research'],
        want_topic: [],
      },
      error: null,
    });

    const { result } = renderHook(() => {
      const sessionState = useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      });
      void sessionState.form.formState.errors;
      return sessionState;
    });

    // 1. Nothing edited yet: leaving does not prompt (no hidden browser-only state, #1000)
    expect(result.current.form.formState.isDirty).toBe(false);
    act(() => {
      result.current.handleGoToPrev();
    });
    expect(result.current.isPromptOpen).toBe(false);

    // 2. Invalid MIME type must not trigger updateAvatar S3 upload
    const badFile = new File(['bad'], 'malicious.svg', {
      type: 'image/svg+xml',
    });
    act(() => {
      result.current.handleAvatarFileChange(badFile);
    });
    expect(mockUpdateAvatar).not.toHaveBeenCalled();

    // 3. Valid file kicks off S3 upload, then preset selection overrides with preset code 'default_3'
    const goodFile = new File(['ok'], 'photo.png', { type: 'image/png' });
    await act(async () => {
      result.current.handleAvatarFileChange(goodFile);
      await Promise.resolve();
    });
    expect(mockUpdateAvatar).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.handleSelectPresetAvatar('/avatars/default_3.webp');
    });
    expect(result.current.form.getValues('avatar')).toBe('default_3');
    expect(result.current.form.getValues('avatarFile')).toBeUndefined();

    // 4. Two positions are allowed again and save as they are (#1000).
    // Submit form -> verify commitProfileMutation receives preset code 'default_3' (not S3 URL)
    await act(async () => {
      await result.current.handleFormSubmit();
    });
    expect(mockCommitProfileMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        values: expect.objectContaining({
          avatar: 'default_3',
          avatarFile: undefined,
          want_position: ['uiux', 'fe'],
          want_skill: ['ux_research'],
          want_topic: [],
        }),
      }),
      expect.anything(),
      expect.anything()
    );
  });

  it('re-hydrates form values when isMentorOnboarding toggles on the same pageUserId (#1336)', () => {
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Mentee User',
        avatar: '',
        is_mentor: false,
        want_position: ['frontend_engineer'],
      },
      error: null,
    });

    const { result, rerender } = renderHook(
      ({ isMentorOnboarding }: { isMentorOnboarding: boolean }) =>
        useProfileEditorSession({
          pageUserId: '1',
          isAuthorized: true,
          isMentorOnboarding,
        }),
      { initialProps: { isMentorOnboarding: false } }
    );

    expect(result.current.isMentorRole).toBe(false);
    expect(result.current.form.getValues('is_mentor')).toBe(false);
    expect(result.current.form.getValues('avatar')).toBe('');
    expect(result.current.form.getValues('want_position')).toEqual([
      'frontend_engineer',
    ]);

    rerender({ isMentorOnboarding: true });

    expect(result.current.isMentorRole).toBe(true);
    expect(result.current.form.getValues('is_mentor')).toBe(true);
    expect(result.current.form.getValues('avatar')).toBe('default_1');
    expect(result.current.form.getValues('want_position')).toEqual([
      'frontend_engineer',
    ]);
  });

  it('preserves isMentorRole=true without injecting preset avatar, delegates the stale-Mentee refetch to ProfileReadModel via expectedIsMentor, and updates clean form when fresh Mentor DTO arrives (#974 / #981)', () => {
    const refetchMock = vi.fn();
    mockUseSession.mockReturnValue({
      data: {
        ...mockSession,
        user: {
          ...mockSession.user,
          id: '1',
          isMentor: true,
        },
      },
      status: 'authenticated',
      update: vi.fn(),
    });
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Stale Mentee Cache',
        avatar: '',
        is_mentor: false,
      },
      isLoading: false,
      error: null,
      refetch: refetchMock,
    });

    const { result, rerender } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      })
    );

    expect(result.current.isMentorRole).toBe(true);
    expect(result.current.form.getValues('is_mentor')).toBe(true);
    expect(result.current.form.getValues('avatar')).toBe('');
    // The single-shot forced refetch now lives behind the read boundary.
    expect(mockUseUserProfileDto).toHaveBeenCalledWith(1, 'zh_TW', undefined, {
      expectedIsMentor: true,
    });
    rerender();
    expect(refetchMock).not.toHaveBeenCalled();

    // Once fresh Mentor DTO arrives on a clean form, it hydrates the Mentor fields
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Fresh Mentor Profile',
        personal_statement: 'Mentor bio',
        is_mentor: true,
      },
      isLoading: false,
      error: null,
      refetch: refetchMock,
    });
    rerender();
    expect(result.current.form.getValues('name')).toBe('Fresh Mentor Profile');
    expect(result.current.form.getValues('statement')).toBe('Mentor bio');
  });

  it('does not clobber dirty edits if user edits before fresh Mentor DTO resolves (#974)', () => {
    const refetchMock = vi.fn();
    mockUseSession.mockReturnValue({
      data: {
        ...mockSession,
        user: {
          ...mockSession.user,
          id: '1',
          isMentor: true,
        },
      },
      status: 'authenticated',
      update: vi.fn(),
    });
    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Stale Mentee Cache',
        is_mentor: false,
      },
      isLoading: false,
      error: null,
      refetch: refetchMock,
    });

    const { result, rerender } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      })
    );

    act(() => {
      result.current.form.setValue('name', 'User Typed Mentor Name', {
        shouldDirty: true,
      });
    });

    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Fresh Mentor Profile',
        is_mentor: true,
      },
      isLoading: false,
      error: null,
      refetch: refetchMock,
    });
    rerender();

    expect(result.current.form.getValues('name')).toBe(
      'User Typed Mentor Name'
    );
  });

  it('restores original S3 avatar on leave/unmount when PUT /profile fails after resolve(), and skips rollback once PUT /profile commits (#943)', async () => {
    mockCommitProfileMutation.mockImplementation(
      (
        ...args: Parameters<
          NonNullable<typeof saveProfileMocks.realCommitProfileMutation>
        >
      ) => saveProfileMocks.realCommitProfileMutation!(...args)
    );

    mockUseUserProfileDto.mockReturnValue({
      userDto: {
        ...mockUserDTO,
        user_id: 1,
        name: 'Initial Name',
        is_mentor: false,
        want_position: ['frontend'],
        want_skill: ['react'],
      },
      error: null,
    });
    mockGetExternalBlob.mockResolvedValue(
      new Blob(['original-s3-bytes'], { type: 'image/jpeg' })
    );
    mockUpdateAvatar
      .mockResolvedValueOnce('https://s3.amazonaws.com/bucket/new-v1.jpg')
      .mockResolvedValueOnce('https://s3.amazonaws.com/bucket/restored.jpg');

    const writeProfileMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('500 Profile Write Failed'));

    const { result, unmount } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
        port: {
          writeProfile: writeProfileMock,
          revalidateProfilePath: vi.fn().mockResolvedValue(undefined),
        },
      })
    );

    const file = new File(['cropped-bytes'], 'cropped.jpg', {
      type: 'image/jpeg',
    });
    await act(async () => {
      result.current.handleAvatarFileChange(file);
      await Promise.resolve();
    });
    expect(mockUpdateAvatar).toHaveBeenCalledTimes(1);

    // Attempt save -> Step 1 resolve() succeeds, Step 2 writeProfile() fails
    await act(async () => {
      await result.current.handleFormSubmit();
    });
    expect(writeProfileMock).toHaveBeenCalledTimes(1);
    expect(mockUpdateAvatar).toHaveBeenCalledTimes(1);

    // User cancels / unmounts after failed PUT -> original S3 bytes MUST be restored!
    unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockUpdateAvatar).toHaveBeenCalledTimes(2);
    await expect(mockUpdateAvatar.mock.calls[1]![0].text()).resolves.toBe(
      'original-s3-bytes'
    );
  });
  it('routes step="avatar_upload" failures to the avatarFile field error and scrolls to #avatarFile instead of the generic toast, matching onboarding (#981)', async () => {
    const { result } = renderHook(() => {
      const s = useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      });
      void s.form.formState.errors;
      return s;
    });

    act(() => {
      result.current.form.reset({
        ...result.current.form.getValues(),
        name: 'Initial Name',
        location: 'TWN',
        years_of_experience: '1_3',
        want_position: ['frontend'],
        want_skill: ['react'],
        want_topic: ['career'],
      });
    });

    mockCommitProfileMutation.mockRejectedValueOnce(
      new LoggedError('upload failed', { step: 'avatar_upload' })
    );
    await act(async () => {
      await result.current.handleFormSubmit();
    });

    expect(mockCommitProfileMutation).toHaveBeenCalledTimes(1);
    expect(result.current.form.formState.errors.avatarFile?.message).toBe(
      '頭像上傳失敗，請重新選擇。'
    );
    expect(mockScrollToField).toHaveBeenCalledWith('avatarFile');
    expect(mockToast).not.toHaveBeenCalled();

    // A profile_write failure keeps the generic toast and leaves avatarFile alone.
    act(() => {
      result.current.form.clearErrors('avatarFile');
    });
    mockScrollToField.mockClear();
    mockCommitProfileMutation.mockRejectedValueOnce(
      new LoggedError('write failed', { step: 'profile_write' })
    );
    await act(async () => {
      await result.current.handleFormSubmit();
    });
    expect(result.current.form.formState.errors.avatarFile).toBeUndefined();
    expect(mockScrollToField).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ description: '儲存失敗，請稍後再試' })
    );
  });

  it('cancels the staged upload natively via AvatarUploadSession.clearStaged when a preset avatar is picked, so save never uploads the stale file (#981)', async () => {
    mockUpdateAvatar.mockResolvedValue('https://cdn.example.com/ok.jpg');
    const { result } = renderHook(() =>
      useProfileEditorSession({
        pageUserId: '1',
        isAuthorized: true,
        isMentorOnboarding: false,
      })
    );
    act(() => {
      result.current.form.reset({
        ...result.current.form.getValues(),
        name: 'Initial Name',
        location: 'TWN',
        years_of_experience: '1_3',
        want_position: ['frontend'],
        want_skill: ['react'],
        want_topic: ['career'],
      });
    });

    const goodFile = new File(['ok'], 'photo.png', { type: 'image/png' });
    await act(async () => {
      result.current.handleAvatarFileChange(goodFile);
      await Promise.resolve();
    });
    act(() => {
      result.current.handleSelectPresetAvatar('/avatars/default_2.webp');
    });

    const callIndex = mockCommitProfileMutation.mock.calls.length;
    await act(async () => {
      await result.current.handleFormSubmit();
    });
    const savePort = mockCommitProfileMutation.mock.calls[callIndex]?.[2] as {
      avatarSession?: { resolve: (f?: File) => Promise<string | undefined> };
    };
    await expect(
      savePort.avatarSession!.resolve(goodFile)
    ).resolves.toBeUndefined();
    // clearStaged may restore the pre-edit S3 bytes, but the staged file
    // itself is never uploaded again by the save.
    expect(
      mockUpdateAvatar.mock.calls.filter(([file]) => file === goodFile)
    ).toHaveLength(1);
  });
  describe('first-time mentor draft (#1022)', () => {
    const completeMentorValues: ProfileFormValues = {
      ...defaultValues,
      is_mentor: true,
      name: 'Jack',
      avatar: 'https://example.com/real-photo.jpg',
      agreed_guidelines: true,
      location: 'TWN',
      years_of_experience: 'THREE_TO_FIVE',
      industry: 'software',
      about: '十年前端經驗，想協助轉職工程師。',
      have_topic: ['resume_review'],
      have_skill: ['react'],
      work_experiences: [
        {
          id: 1,
          job: 'Software Developer',
          company: 'Scotiabank',
          job_period_start: '2022',
          job_period_end: 'now',
          industry: 'software',
          job_location: 'CAN',
          description: 'Frontend',
          is_primary: true,
        },
      ],
      educations: [
        {
          id: 1,
          subject: '醫學工程',
          school: '中原大學',
          education_period_start: '2012',
          education_period_end: '2016',
        },
      ],
      links: {
        ...defaultValues.links,
        linkedin: 'https://www.linkedin.com/in/jack',
      },
    };

    beforeEach(() => {
      mockUseSession.mockReturnValue({
        data: { ...mockSession, user: { ...mockSession.user, id: '1' } },
        status: 'authenticated',
        update: vi.fn(),
      });
      window.localStorage.clear();
      resumeOnboardingDraftSaving(1, 'mentor');
      saveOnboardingDraft(1, 'mentor', { step: 2, values: { name: 'Draft' } });
    });

    it('exposes the logged-in user as draftUserId only on their own page', () => {
      const own = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '1',
          isAuthorized: true,
          isMentorOnboarding: true,
        })
      );
      expect(own.result.current.draftUserId).toBe('1');
      own.unmount();

      const other = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '2',
          isAuthorized: true,
          isMentorOnboarding: true,
        })
      );
      expect(other.result.current.draftUserId).toBeUndefined();
      other.unmount();

      mockUseSession.mockReturnValue({
        data: null,
        status: 'loading',
        update: vi.fn(),
      });
      const loading = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '1',
          isAuthorized: true,
          isMentorOnboarding: true,
        })
      );
      expect(loading.result.current.draftUserId).toBeUndefined();
    });

    it('clears no draft when the URL names another user than the logged-in one (the draft belongs to the page owner only)', async () => {
      resumeOnboardingDraftSaving(2, 'mentor');
      saveOnboardingDraft(2, 'mentor', { step: 1, values: { name: 'Other' } });
      const { result } = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '2',
          isAuthorized: true,
          isMentorOnboarding: true,
        })
      );
      act(() => {
        result.current.form.reset(completeMentorValues);
      });

      await act(async () => {
        await result.current.handleFormSubmit();
      });

      expect(mockCommitProfileMutation).toHaveBeenCalledTimes(1);
      expect(loadOnboardingDraft(1, 'mentor')?.values.name).toBe('Draft');
      expect(loadOnboardingDraft(2, 'mentor')?.values.name).toBe('Other');
    });

    it('clears the mentor draft once 完成建立 is saved', async () => {
      const { result } = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '1',
          isAuthorized: true,
          isMentorOnboarding: true,
        })
      );
      act(() => {
        result.current.form.reset(completeMentorValues);
      });

      await act(async () => {
        await result.current.handleFormSubmit();
      });

      expect(mockCommitProfileMutation).toHaveBeenCalledTimes(1);
      expect(loadOnboardingDraft(1, 'mentor')).toBeNull();
    });

    it('keeps the draft when the save fails', async () => {
      mockCommitProfileMutation.mockRejectedValue(new Error('boom'));
      const { result } = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '1',
          isAuthorized: true,
          isMentorOnboarding: true,
        })
      );
      act(() => {
        result.current.form.reset(completeMentorValues);
      });

      await act(async () => {
        await result.current.handleFormSubmit();
      });

      expect(loadOnboardingDraft(1, 'mentor')).not.toBeNull();
    });

    it('does not touch the mentor draft when an existing profile is saved', async () => {
      const { result } = renderHook(() =>
        useProfileEditorSession({
          pageUserId: '1',
          isAuthorized: true,
          isMentorOnboarding: false,
        })
      );
      act(() => {
        result.current.form.reset({
          ...result.current.form.getValues(),
          name: 'Initial Name',
          location: 'TWN',
          years_of_experience: '1_3',
          want_position: ['frontend'],
          want_skill: ['react'],
          want_topic: ['career'],
        });
      });

      await act(async () => {
        await result.current.handleFormSubmit();
      });

      expect(mockCommitProfileMutation).toHaveBeenCalledTimes(1);
      expect(loadOnboardingDraft(1, 'mentor')).not.toBeNull();
    });
  });
});
