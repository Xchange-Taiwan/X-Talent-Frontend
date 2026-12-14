'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import {
  loadOnboardingDraft,
  type OnboardingDraft,
  type OnboardingDraftUserId,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from '@/lib/onboarding/onboardingDraftStorage';
import type {
  OnboardingRole,
  ProfileFormValues,
} from '@/schemas/profileSchema';

/** Waits for typing to pause before writing to localStorage. */
export const ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS = 400;

export interface UseOnboardingDraftOptions {
  /** The logged-in user; no draft is read or written while it is unknown. */
  userId: OnboardingDraftUserId | null | undefined;
  role: OnboardingRole;
  form: UseFormReturn<ProfileFormValues>;
  /** 0-based index of the step on screen. */
  currentIndex: number;
  totalSteps: number;
  goTo: (index: number) => void;
  enabled?: boolean;
}

export interface OnboardingDraftControls {
  /** A saved draft exists and the user has not started something new. */
  canResume: boolean;
  /** 繼續上次填寫: put the saved values back and jump to the saved step. */
  resume: () => void;
}

/**
 * localStorage draft of an onboarding wizard (#1022).
 *
 * Saving: once the user has really started (a field was edited, or they moved
 * past step 1) every change and every step change is written after a short
 * debounce, and flushed when the page is hidden or the wizard unmounts. The
 * form's initial values and the session prefill are not "started", so opening
 * the page never overwrites an earlier draft; typing does (the draft is then
 * what is on screen, so the resume link goes away).
 *
 * Resuming: only on `resume()` (the user clicked 繼續上次填寫), so a form that
 * hydrates from the server (mentor profile) is never overwritten behind the
 * user's back. Fields the current form does not have are skipped.
 */
export function useOnboardingDraft({
  userId,
  role,
  form,
  currentIndex,
  totalSteps,
  goTo,
  enabled = true,
}: UseOnboardingDraftOptions): OnboardingDraftControls {
  const active = enabled && userId !== null && userId !== undefined;
  const scopeKey = active ? `${String(userId)}:${role}` : null;

  const [savedDraft, setSavedDraft] = useState<OnboardingDraft | null>(null);
  const [isEngaged, setIsEngaged] = useState(false);
  const [isRestored, setIsRestored] = useState(false);

  // Reading these in render subscribes react-hook-form to dirty tracking, so
  // `getFieldState(name).isDirty` is kept up to date for the watch below.
  void form.formState.isDirty;
  void form.formState.dirtyFields;

  const engagedRef = useRef(false);
  const indexRef = useRef(currentIndex);
  indexRef.current = currentIndex;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPendingRef = useRef(false);
  // The form values as they were when the save was scheduled. Flushing writes
  // this snapshot, not the live form, so a later `form.reset` by the parent (a
  // new account on the same page) cannot change what an earlier user's pending
  // save writes.
  const pendingValuesRef = useRef<ProfileFormValues | null>(null);
  // The scope (user + role) the pending save was scheduled for. A save is only
  // written to that same scope's key, never to whichever scope is current when
  // the timer fires (#1022: a user switch must not carry the old form over).
  const pendingScopeKeyRef = useRef<string | null>(null);
  const scopeRef = useRef({ userId, role, active });
  scopeRef.current = { userId, role, active };
  const scopeKeyRef = useRef(scopeKey);
  scopeKeyRef.current = scopeKey;
  const markEngaged = useCallback(() => {
    if (engagedRef.current) return;
    engagedRef.current = true;
    setIsEngaged(true);
  }, []);

  // New user or role: drop any pending save of the previous scope (it must not
  // be written to the new key), read the new user's draft, start "not started"
  // again.
  useEffect(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    hasPendingRef.current = false;
    pendingValuesRef.current = null;
    pendingScopeKeyRef.current = null;
    engagedRef.current = false;
    setIsEngaged(false);
    setIsRestored(false);
    if (!scopeKey) {
      setSavedDraft(null);
      return;
    }
    resumeOnboardingDraftSaving(userId, role);
    setSavedDraft(loadOnboardingDraft(userId, role));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scopeKey encodes userId + role
  }, [scopeKey]);

  // Moving past step 1 is the user starting. (Reading `formState.isDirty` at
  // mount is not: a new account's wizard still sees the previous account's
  // dirty form on its first render until the parent resets it, #1022.)
  const hasAdvanced = currentIndex > 0;
  useEffect(() => {
    if (active && hasAdvanced) markEngaged();
  }, [active, hasAdvanced, markEngaged]);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!hasPendingRef.current) return;
    hasPendingRef.current = false;
    const pendingScopeKey = pendingScopeKeyRef.current;
    const pendingValues = pendingValuesRef.current;
    pendingScopeKeyRef.current = null;
    pendingValuesRef.current = null;
    const scope = scopeRef.current;
    if (!scope.active) return;
    if (pendingScopeKey === null || pendingScopeKey !== scopeKeyRef.current) {
      return;
    }
    if (!engagedRef.current) return;
    saveOnboardingDraft(scope.userId, scope.role, {
      step: indexRef.current,
      values: pendingValues ?? form.getValues(),
    });
  }, [form]);

  const scheduleSave = useCallback(() => {
    if (!scopeRef.current.active) return;
    hasPendingRef.current = true;
    pendingValuesRef.current = form.getValues();
    pendingScopeKeyRef.current = scopeKeyRef.current;
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(flush, ONBOARDING_DRAFT_SAVE_DEBOUNCE_MS);
  }, [flush, form]);

  // The user engages by editing: a real `change` event (typing, picking), or a
  // programmatic edit that leaves its field dirty (preset avatar, skill
  // dialog). A reset, the session prefill and the initial values emit neither.
  // A whole-form event (a reset: no field name) is ignored altogether: when the
  // parent resets the form for a new account, the previous account's wizard is
  // still subscribed for a moment and must not turn that blank form into a save.
  useEffect(() => {
    if (!active) return undefined;
    const subscription = form.watch((_value, { name, type }) => {
      if (!name) return;
      if (type === 'change' || form.getFieldState(name).isDirty) {
        markEngaged();
      }
      scheduleSave();
    });
    return () => subscription.unsubscribe();
  }, [active, form, markEngaged, scheduleSave]);

  // Moving between steps is saved too (the saved step is where to come back to).
  useEffect(() => {
    scheduleSave();
  }, [currentIndex, scheduleSave]);

  useEffect(() => {
    if (!active) return undefined;
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
      flush();
    };
  }, [active, flush]);

  const resume = useCallback(() => {
    const draft = savedDraft ?? loadOnboardingDraft(userId, role);
    if (!draft) return;
    const current = form.getValues() as Record<string, unknown>;
    for (const [field, value] of Object.entries(draft.values)) {
      if (!(field in current)) continue;
      form.setValue(field as never, value as never, {
        shouldDirty: true,
        shouldValidate: false,
      });
    }
    setIsRestored(true);
    markEngaged();
    goTo(Math.min(Math.max(draft.step, 0), Math.max(totalSteps - 1, 0)));
  }, [form, goTo, markEngaged, role, savedDraft, totalSteps, userId]);

  return {
    canResume: active && savedDraft !== null && !isEngaged && !isRestored,
    resume,
  };
}
