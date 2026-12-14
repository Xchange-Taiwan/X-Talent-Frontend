import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearAllOnboardingDrafts,
  clearOnboardingDraft,
  clearOnboardingDraftsExceptUser,
  getOnboardingDraftKey,
  loadOnboardingDraft,
  ONBOARDING_DRAFT_KEY_PREFIX,
  ONBOARDING_DRAFT_TTL_MS,
  resumeOnboardingDraftSaving,
  saveOnboardingDraft,
} from './onboardingDraftStorage';

describe('onboardingDraftStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resumeOnboardingDraftSaving(7, 'mentee');
    resumeOnboardingDraftSaving(7, 'mentor');
    resumeOnboardingDraftSaving(8, 'mentee');
  });

  it('keys the draft by version, logged-in user id and role', () => {
    expect(getOnboardingDraftKey(7, 'mentee')).toBe(
      'xtalent:onboarding-draft:v1:7:mentee'
    );
    expect(getOnboardingDraftKey('7', 'mentor')).toBe(
      'xtalent:onboarding-draft:v1:7:mentor'
    );
    expect(ONBOARDING_DRAFT_KEY_PREFIX).toBe('xtalent:onboarding-draft:v1:');
  });

  it('has no key (and stores nothing) without a logged-in user id', () => {
    expect(getOnboardingDraftKey(undefined, 'mentee')).toBeNull();
    expect(getOnboardingDraftKey(0, 'mentee')).toBeNull();
    expect(getOnboardingDraftKey(Number.NaN, 'mentee')).toBeNull();
    expect(getOnboardingDraftKey('  ', 'mentee')).toBeNull();
    expect(
      saveOnboardingDraft(undefined, 'mentee', {
        step: 1,
        values: { name: 'Jack' },
      })
    ).toBe(false);
    expect(window.localStorage.length).toBe(0);
    expect(loadOnboardingDraft(undefined, 'mentee')).toBeNull();
  });

  it('saves and loads the values and the step', () => {
    saveOnboardingDraft(7, 'mentee', {
      step: 2,
      values: {
        name: '陳大明',
        location: 'TWN',
        want_position: ['frontend_engineer'],
      },
    });
    const draft = loadOnboardingDraft(7, 'mentee');
    expect(draft).toMatchObject({
      version: 1,
      step: 2,
      values: {
        name: '陳大明',
        location: 'TWN',
        want_position: ['frontend_engineer'],
      },
    });
  });

  it('keeps drafts of different users and roles apart', () => {
    saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
    saveOnboardingDraft(7, 'mentor', { step: 3, values: { name: 'B' } });
    saveOnboardingDraft(8, 'mentee', { step: 0, values: { name: 'C' } });

    expect(loadOnboardingDraft(7, 'mentee')?.values.name).toBe('A');
    expect(loadOnboardingDraft(7, 'mentor')?.values.name).toBe('B');
    expect(loadOnboardingDraft(8, 'mentee')?.values.name).toBe('C');
    expect(loadOnboardingDraft(8, 'mentor')).toBeNull();
    expect(loadOnboardingDraft(9, 'mentee')).toBeNull();
  });

  it('never stores an uploaded photo: no avatarFile, no blob or uploaded URL', () => {
    const file = new File(['x'], 'me.png', { type: 'image/png' });
    saveOnboardingDraft(7, 'mentee', {
      step: 0,
      values: {
        name: 'Jack',
        avatarFile: file,
        avatar: 'blob:http://localhost/abc',
      },
    });
    const raw = window.localStorage.getItem(
      getOnboardingDraftKey(7, 'mentee') as string
    ) as string;
    expect(raw).not.toContain('avatarFile');
    expect(raw).not.toContain('blob:');
    expect(loadOnboardingDraft(7, 'mentee')?.values.avatar).toBeUndefined();

    saveOnboardingDraft(7, 'mentee', {
      step: 0,
      values: {
        name: 'Jack',
        avatar: 'https://cdn.example.com/avatars/7/photo.webp?v=1',
      },
    });
    expect(loadOnboardingDraft(7, 'mentee')?.values.avatar).toBeUndefined();
  });

  it('keeps a preset illustration, normalised to its code', () => {
    saveOnboardingDraft(7, 'mentee', {
      step: 0,
      values: { name: 'Jack', avatar: '/avatars/default_3.webp' },
    });
    expect(loadOnboardingDraft(7, 'mentee')?.values.avatar).toBe('default_3');

    saveOnboardingDraft(7, 'mentee', {
      step: 0,
      values: { name: 'Jack', avatar: 'default_5' },
    });
    expect(loadOnboardingDraft(7, 'mentee')?.values.avatar).toBe('default_5');
  });

  it('only stores whitelisted form fields', () => {
    saveOnboardingDraft(7, 'mentor', {
      step: 1,
      values: {
        name: 'Jack',
        role: 'mentor',
        is_mentor: true,
        onboarding: true,
        language: 'zh_TW',
        statement: 'secret',
      },
    });
    expect(loadOnboardingDraft(7, 'mentor')?.values).toEqual({ name: 'Jack' });
  });

  it('stores nested mentor data as plain JSON (links, experiences)', () => {
    saveOnboardingDraft(7, 'mentor', {
      step: 3,
      values: {
        name: 'Jack',
        links: { linkedin: 'https://www.linkedin.com/in/jack' },
        work_experiences: [{ id: 1, company: 'Acme' } as never],
      } as never,
    });
    const draft = loadOnboardingDraft(7, 'mentor');
    expect(draft?.step).toBe(3);
    expect(draft?.values.links).toMatchObject({
      linkedin: 'https://www.linkedin.com/in/jack',
    });
    expect(draft?.values.work_experiences).toEqual([
      { id: 1, company: 'Acme' },
    ]);
  });

  it('discards a draft written under another schema version', () => {
    const key = getOnboardingDraftKey(7, 'mentee') as string;
    window.localStorage.setItem(
      key,
      JSON.stringify({ version: 2, step: 1, values: { name: 'Jack' } })
    );
    expect(loadOnboardingDraft(7, 'mentee')).toBeNull();
    expect(window.localStorage.getItem(key)).toBeNull();
  });

  it.each([
    ['invalid JSON', '{not json'],
    ['a non-object payload', '"text"'],
    ['a missing step', JSON.stringify({ version: 1, values: { name: 'A' } })],
    [
      'a negative step',
      JSON.stringify({ version: 1, step: -1, values: { name: 'A' } }),
    ],
    [
      'non-object values',
      JSON.stringify({ version: 1, step: 1, values: 'nope' }),
    ],
  ])('discards %s', (_label, raw) => {
    const key = getOnboardingDraftKey(7, 'mentee') as string;
    window.localStorage.setItem(key, raw);
    expect(loadOnboardingDraft(7, 'mentee')).toBeNull();
    expect(window.localStorage.getItem(key)).toBeNull();
  });

  it('ignores fields of the wrong type when loading', () => {
    const key = getOnboardingDraftKey(7, 'mentee') as string;
    window.localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        step: 1,
        values: { name: 42, want_position: 'x', location: 'TWN' },
        savedAt: Date.now(),
      })
    );
    expect(loadOnboardingDraft(7, 'mentee')?.values).toEqual({
      location: 'TWN',
    });
  });

  it('treats an untouched first-step draft as no draft', () => {
    saveOnboardingDraft(7, 'mentee', { step: 0, values: {} });
    expect(loadOnboardingDraft(7, 'mentee')).toBeNull();
  });

  it('clearOnboardingDraft removes the draft and blocks late saves until resumed', () => {
    saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
    clearOnboardingDraft(7, 'mentee');
    expect(loadOnboardingDraft(7, 'mentee')).toBeNull();

    // A debounced save from the page that just finished must not undo it.
    expect(
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } })
    ).toBe(false);
    expect(loadOnboardingDraft(7, 'mentee')).toBeNull();

    resumeOnboardingDraftSaving(7, 'mentee');
    expect(
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'B' } })
    ).toBe(true);
    expect(loadOnboardingDraft(7, 'mentee')?.values.name).toBe('B');
  });

  it('clearAllOnboardingDrafts removes every user, role and version, nothing else', () => {
    saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
    saveOnboardingDraft(7, 'mentor', { step: 1, values: { name: 'B' } });
    saveOnboardingDraft(8, 'mentee', { step: 1, values: { name: 'C' } });
    window.localStorage.setItem(
      'xtalent:onboarding-draft:v0:7:mentee',
      '{"old":true}'
    );
    window.localStorage.setItem('xtalent:pending-favorite-mentor', '{"a":1}');

    clearAllOnboardingDrafts();

    expect(loadOnboardingDraft(7, 'mentee')).toBeNull();
    expect(loadOnboardingDraft(7, 'mentor')).toBeNull();
    expect(loadOnboardingDraft(8, 'mentee')).toBeNull();
    expect(
      window.localStorage.getItem('xtalent:onboarding-draft:v0:7:mentee')
    ).toBeNull();
    expect(window.localStorage.getItem('xtalent:pending-favorite-mentor')).toBe(
      '{"a":1}'
    );
  });

  describe('7-day expiry', () => {
    const NOW = new Date('2026-12-14T12:00:00.000Z');

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(NOW);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('is 7 days', () => {
      expect(ONBOARDING_DRAFT_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
    });

    it('still returns a draft saved just inside the limit', () => {
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
      vi.setSystemTime(NOW.getTime() + ONBOARDING_DRAFT_TTL_MS);
      expect(loadOnboardingDraft(7, 'mentee')?.values.name).toBe('A');
    });

    it('discards and deletes a draft older than 7 days when it is read', () => {
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
      const key = getOnboardingDraftKey(7, 'mentee') as string;
      vi.setSystemTime(NOW.getTime() + ONBOARDING_DRAFT_TTL_MS + 1);

      expect(loadOnboardingDraft(7, 'mentee')).toBeNull();
      expect(window.localStorage.getItem(key)).toBeNull();
    });

    it('treats a payload without a usable savedAt as expired', () => {
      const key = getOnboardingDraftKey(7, 'mentee') as string;
      window.localStorage.setItem(
        key,
        JSON.stringify({ version: 1, step: 1, values: { name: 'A' } })
      );
      expect(loadOnboardingDraft(7, 'mentee')).toBeNull();
      expect(window.localStorage.getItem(key)).toBeNull();
    });

    it('a fresh save after expiry starts a new 7 days', () => {
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
      vi.setSystemTime(NOW.getTime() + ONBOARDING_DRAFT_TTL_MS + 1);
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'B' } });
      expect(loadOnboardingDraft(7, 'mentee')?.values.name).toBe('B');
    });
  });

  describe('clearOnboardingDraftsExceptUser', () => {
    it('removes every other user id (all roles and versions), keeps the given user and unrelated keys', () => {
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
      saveOnboardingDraft(7, 'mentor', { step: 1, values: { name: 'B' } });
      saveOnboardingDraft(8, 'mentee', { step: 1, values: { name: 'C' } });
      saveOnboardingDraft(77, 'mentor', { step: 1, values: { name: 'D' } });
      window.localStorage.setItem(
        'xtalent:onboarding-draft:v0:8:mentee',
        '{"old":true}'
      );
      window.localStorage.setItem(
        'xtalent:onboarding-draft:v0:7:mentee',
        '{"old":true}'
      );
      window.localStorage.setItem('xtalent:pending-favorite-mentor', '{"a":1}');

      clearOnboardingDraftsExceptUser('7');

      expect(loadOnboardingDraft(7, 'mentee')?.values.name).toBe('A');
      expect(loadOnboardingDraft(7, 'mentor')?.values.name).toBe('B');
      expect(loadOnboardingDraft(8, 'mentee')).toBeNull();
      expect(loadOnboardingDraft(77, 'mentor')).toBeNull();
      expect(
        window.localStorage.getItem('xtalent:onboarding-draft:v0:8:mentee')
      ).toBeNull();
      expect(
        window.localStorage.getItem('xtalent:onboarding-draft:v0:7:mentee')
      ).not.toBeNull();
      expect(
        window.localStorage.getItem('xtalent:pending-favorite-mentor')
      ).toBe('{"a":1}');
    });

    it('does nothing without a valid user id (never wipes by accident)', () => {
      saveOnboardingDraft(7, 'mentee', { step: 1, values: { name: 'A' } });
      clearOnboardingDraftsExceptUser(undefined);
      clearOnboardingDraftsExceptUser(null);
      clearOnboardingDraftsExceptUser('  ');
      expect(loadOnboardingDraft(7, 'mentee')?.values.name).toBe('A');
    });
  });
});
