import { act, render, renderHook, screen } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  loadOnboardingDraft,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import {
  onboardingDefaultValues,
  type OnboardingRole,
  type ProfileFormValues,
} from '@/schemas/profileSchema';

import {
  ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS,
  useOnboardingDraft,
} from './useOnboardingDraft';

interface Props {
  userId: string | number | null | undefined;
  role?: OnboardingRole;
  enabled?: boolean;
}

function renderDraftHook(initial: Props) {
  return renderHook(
    (props: Props) => {
      const form = useForm<ProfileFormValues>({
        defaultValues: onboardingDefaultValues,
      });
      const controls = useOnboardingDraft({
        userId: props.userId,
        role: props.role ?? 'mentee',
        form,
        currentIndex: 0,
        totalSteps: 4,
        goTo: vi.fn(),
        enabled: props.enabled,
      });
      return { form, controls };
    },
    { initialProps: initial }
  );
}

describe('useOnboardingDraft (#1022)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    for (const id of [1, 2]) {
      resumeOnboardingDraftSaving(id, 'mentee');
      resumeOnboardingDraftSaving(id, 'mentor');
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves what was typed after the debounce, under the current user', () => {
    const { result } = renderDraftHook({ userId: 1 });
    act(() => {
      result.current.form.setValue('name', 'Alice', { shouldDirty: true });
    });
    expect(loadOnboardingDraft(1, 'mentee')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS + 10);
    });
    expect(loadOnboardingDraft(1, 'mentee')?.values.name).toBe('Alice');
  });

  it('never reads or writes a draft while the user is unknown', () => {
    saveOnboardingDraft(1, 'mentee', { step: 1, values: { name: 'Alice' } });
    const { result } = renderDraftHook({ userId: undefined });
    expect(result.current.controls.canResume).toBe(false);

    act(() => {
      result.current.form.setValue('name', 'Typed', { shouldDirty: true });
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS + 10);
    });
    expect(loadOnboardingDraft(1, 'mentee')?.values.name).toBe('Alice');
    expect(window.localStorage.length).toBe(1);
  });

  it('drops the pending save when the user changes: the new key never gets the old form, the old key is not rewritten', () => {
    saveOnboardingDraft(1, 'mentee', { step: 1, values: { name: 'Old1' } });
    const { result, rerender } = renderDraftHook({ userId: 1 });
    act(() => {
      result.current.form.setValue('name', 'Alice (typed as user 1)', {
        shouldDirty: true,
      });
    });

    // The account changes while the debounce is still pending.
    rerender({ userId: 2 });
    act(() => {
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5);
    });

    expect(loadOnboardingDraft(2, 'mentee')).toBeNull();
    expect(loadOnboardingDraft(1, 'mentee')?.values.name).toBe('Old1');
    expect(window.localStorage.length).toBe(1);
  });

  it('does not write the old form into the new key when a later change arrives from the same mounted form', () => {
    const { result, rerender } = renderDraftHook({ userId: 1 });
    act(() => {
      result.current.form.setValue('name', 'Alice', { shouldDirty: true });
    });
    rerender({ userId: 2 });

    // Nothing is typed for user 2: even after the debounce window nothing is
    // saved, and the new user sees no resume link from the old content.
    act(() => {
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5);
    });
    expect(loadOnboardingDraft(2, 'mentee')).toBeNull();
    expect(result.current.controls.canResume).toBe(false);
  });

  it('a role change is a scope change too: the pending mentee save is not written as mentor', () => {
    const { result, rerender } = renderDraftHook({ userId: 1, role: 'mentee' });
    act(() => {
      result.current.form.setValue('name', 'Alice', { shouldDirty: true });
    });
    rerender({ userId: 1, role: 'mentor' });
    act(() => {
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5);
    });
    expect(loadOnboardingDraft(1, 'mentor')).toBeNull();
    expect(loadOnboardingDraft(1, 'mentee')).toBeNull();
  });

  it('after a user change, what the new user types is saved under the new key only', () => {
    saveOnboardingDraft(1, 'mentee', { step: 1, values: { name: 'Old1' } });
    const { result, rerender } = renderDraftHook({ userId: 1 });
    rerender({ userId: 2 });

    act(() => {
      result.current.form.setValue('name', 'Bob', { shouldDirty: true });
    });
    act(() => {
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS + 10);
    });

    expect(loadOnboardingDraft(2, 'mentee')?.values.name).toBe('Bob');
    expect(loadOnboardingDraft(1, 'mentee')?.values.name).toBe('Old1');
  });

  it('flushes the pending save to its own user when the wizard unmounts', () => {
    const { result, unmount } = renderDraftHook({ userId: 1 });
    act(() => {
      result.current.form.setValue('name', 'Alice', { shouldDirty: true });
    });
    unmount();
    expect(loadOnboardingDraft(1, 'mentee')?.values.name).toBe('Alice');
  });

  it("offers the new user's own draft (not the previous user's) to resume", () => {
    saveOnboardingDraft(1, 'mentee', { step: 2, values: { name: 'One' } });
    saveOnboardingDraft(2, 'mentee', { step: 3, values: { name: 'Two' } });
    const { result, rerender } = renderDraftHook({ userId: 1 });
    expect(result.current.controls.canResume).toBe(true);

    rerender({ userId: 2 });
    act(() => {
      result.current.controls.resume();
    });
    expect(result.current.form.getValues('name')).toBe('Two');
  });
});

describe('useOnboardingDraft: session switches directly from user A to user B (#1022)', () => {
  let formRef: UseFormReturn<ProfileFormValues> | null = null;

  function Wizard({
    userId,
    form,
  }: {
    userId: number;
    form: UseFormReturn<ProfileFormValues>;
  }) {
    const { canResume } = useOnboardingDraft({
      userId,
      role: 'mentee',
      form,
      currentIndex: 0,
      totalSteps: 4,
      goTo: vi.fn(),
    });
    return canResume ? <button type="button">繼續上次填寫</button> : null;
  }

  // Mirrors the page: one form for the page, a wizard re-keyed by user id, and
  // (optionally) the container's layout-effect reset when the user changes.
  function Page({
    userId,
    resetOnSwitch,
  }: {
    userId: number;
    resetOnSwitch: boolean;
  }) {
    const form = useForm<ProfileFormValues>({
      defaultValues: onboardingDefaultValues,
    });
    formRef = form;
    const previousUserId = useRef(userId);
    useLayoutEffect(() => {
      if (previousUserId.current !== userId && resetOnSwitch) {
        form.reset(onboardingDefaultValues);
      }
      previousUserId.current = userId;
    }, [form, userId, resetOnSwitch]);
    return <Wizard key={userId} userId={userId} form={form} />;
  }

  const draftB = { step: 2, values: { name: 'Bob saved' } };
  let storedB = '';

  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    for (const id of [1, 2]) resumeOnboardingDraftSaving(id, 'mentee');
    formRef = null;
    saveOnboardingDraft(2, 'mentee', draftB);
    storedB = JSON.stringify(loadOnboardingDraft(2, 'mentee'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['the page resets the form for the new user', true],
    ['the form still holds the previous (dirty) values', false],
  ])(
    "keeps the new user's saved draft and offers 繼續上次填寫 when %s",
    (_label, resetOnSwitch) => {
      const { rerender } = render(
        <Page userId={1} resetOnSwitch={resetOnSwitch} />
      );
      act(() => {
        formRef?.setValue('name', 'Alice typed as A', { shouldDirty: true });
      });

      rerender(<Page userId={2} resetOnSwitch={resetOnSwitch} />);
      act(() => {
        vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5);
      });

      expect(JSON.stringify(loadOnboardingDraft(2, 'mentee'))).toBe(storedB);
      expect(
        screen.getByRole('button', { name: '繼續上次填寫' })
      ).toBeInTheDocument();
      // A's own draft is what A typed, not what the page was reset to.
      expect(loadOnboardingDraft(1, 'mentee')?.values.name).toBe(
        'Alice typed as A'
      );
    }
  );

  it('still saves what B types after the switch, under B only', () => {
    const { rerender } = render(<Page userId={1} resetOnSwitch />);
    act(() => {
      formRef?.setValue('name', 'Alice', { shouldDirty: true });
    });
    rerender(<Page userId={2} resetOnSwitch />);
    act(() => {
      formRef?.setValue('name', 'Bob typed', { shouldDirty: true });
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS + 10);
    });
    expect(loadOnboardingDraft(2, 'mentee')?.values.name).toBe('Bob typed');
    expect(
      screen.queryByRole('button', { name: '繼續上次填寫' })
    ).not.toBeInTheDocument();
  });

  it('a form reset or prefill alone is not the user starting: nothing is saved', () => {
    const { result } = renderDraftHook({ userId: 1 });
    act(() => {
      result.current.form.reset(onboardingDefaultValues);
      result.current.form.setValue('name', 'Prefilled', { shouldDirty: false });
      vi.advanceTimersByTime(ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS * 5);
    });
    expect(loadOnboardingDraft(1, 'mentee')).toBeNull();
  });
});
