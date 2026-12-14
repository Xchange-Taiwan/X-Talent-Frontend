import { toPresetAvatarCode } from '@/lib/avatar/avatarUrl';
import type {
  OnboardingRole,
  ProfileFormValues,
} from '@/schemas/profileSchema';

/**
 * localStorage draft of an unfinished onboarding (#1022): the form fields and
 * the step the user was on, so 繼續上次填寫 can bring both back.
 *
 * - One draft per logged-in user and role (`mentee` / `mentor`), so another
 *   account on the same browser never sees it.
 * - The key carries the schema version; a payload with a different version, a
 *   different shape or invalid JSON is discarded.
 * - Uploaded photos are never stored (`avatarFile`, blob URLs, uploaded URLs);
 *   a preset illustration code is.
 * - Cleared by 完成建立 and by logout (`clearAllOnboardingDrafts`).
 * - Trade-off: an expired session (`refresh_token_error`) deliberately keeps
 *   the draft so the same person can sign back in and resume, which leaves
 *   form text (name, about, work history) on a possibly shared browser. Two
 *   limits bound that: a draft older than `ONBOARDING_DRAFT_TTL_MS` is deleted
 *   on read, and a sign-in purges the drafts of every other user id
 *   (`clearOnboardingDraftsExceptUser`).
 */
export const ONBOARDING_DRAFT_VERSION = 1;
const ONBOARDING_DRAFT_NAMESPACE = 'xtalent:onboarding-draft:';
export const ONBOARDING_DRAFT_KEY_PREFIX = `${ONBOARDING_DRAFT_NAMESPACE}v${ONBOARDING_DRAFT_VERSION}:`;

/** A draft not saved for this long is discarded (and deleted) when read. */
export const ONBOARDING_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type OnboardingDraftUserId = string | number;

/** Form fields a draft may hold; everything else is never persisted. */
type DraftStringField =
  'name' | 'location' | 'industry' | 'years_of_experience' | 'about';
type DraftListField =
  'have_topic' | 'have_skill' | 'want_position' | 'want_skill' | 'want_topic';

const DRAFT_STRING_FIELDS: readonly DraftStringField[] = [
  'name',
  'location',
  'industry',
  'years_of_experience',
  'about',
];
const DRAFT_LIST_FIELDS: readonly DraftListField[] = [
  'have_topic',
  'have_skill',
  'want_position',
  'want_skill',
  'want_topic',
];

export type OnboardingDraftValues = Partial<
  Pick<
    ProfileFormValues,
    | DraftStringField
    | DraftListField
    | 'work_experiences'
    | 'educations'
    | 'avatar'
    | 'agreed_guidelines'
    | 'links'
  >
>;

export interface OnboardingDraft {
  version: typeof ONBOARDING_DRAFT_VERSION;
  /** 0-based index of the step the user was on. */
  step: number;
  values: OnboardingDraftValues;
  savedAt: number;
}

/** After 完成建立 / logout nothing may write the draft back (see below). */
const suppressedKeys = new Set<string>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidUserId(userId: unknown): userId is OnboardingDraftUserId {
  if (typeof userId === 'number') {
    return Number.isSafeInteger(userId) && userId > 0;
  }
  return typeof userId === 'string' && userId.trim().length > 0;
}

/** `null` while there is no logged-in user to scope a draft to. */
export function getOnboardingDraftKey(
  userId: OnboardingDraftUserId | null | undefined,
  role: OnboardingRole
): string | null {
  if (!isValidUserId(userId)) return null;
  return `${ONBOARDING_DRAFT_KEY_PREFIX}${String(userId).trim()}:${role}`;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    // Storage blocked (privacy mode, disabled cookies).
    return null;
  }
}

/**
 * Picks the persistable part of the form: the whitelisted fields only, and
 * `avatar` only when it is a preset illustration (a Google prefill, an
 * uploaded photo URL or a blob URL is not).
 */
export function pickOnboardingDraftValues(
  values: Partial<ProfileFormValues> | null | undefined
): OnboardingDraftValues {
  if (!values) return {};
  const picked: OnboardingDraftValues = {};

  for (const field of DRAFT_STRING_FIELDS) {
    const value = values[field];
    if (typeof value === 'string') picked[field] = value;
  }
  for (const field of DRAFT_LIST_FIELDS) {
    const value = values[field];
    if (
      Array.isArray(value) &&
      value.every((item) => typeof item === 'string')
    ) {
      picked[field] = [...value];
    }
  }
  // A JSON round trip keeps only plain data (no File / Date instances).
  if (
    Array.isArray(values.work_experiences) &&
    values.work_experiences.every(isRecord)
  ) {
    picked.work_experiences = JSON.parse(
      JSON.stringify(values.work_experiences)
    ) as ProfileFormValues['work_experiences'];
  }
  if (Array.isArray(values.educations) && values.educations.every(isRecord)) {
    picked.educations = JSON.parse(
      JSON.stringify(values.educations)
    ) as ProfileFormValues['educations'];
  }
  if (typeof values.agreed_guidelines === 'boolean') {
    picked.agreed_guidelines = values.agreed_guidelines;
  }
  if (isRecord(values.links)) {
    picked.links = JSON.parse(
      JSON.stringify(values.links)
    ) as ProfileFormValues['links'];
  }
  const presetAvatar = toPresetAvatarCode(values.avatar);
  if (presetAvatar) picked.avatar = presetAvatar;

  return picked;
}

function parseDraft(raw: string): OnboardingDraft | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (parsed.version !== ONBOARDING_DRAFT_VERSION) return null;
  const { step, values, savedAt } = parsed;
  if (
    typeof step !== 'number' ||
    !Number.isInteger(step) ||
    step < 0 ||
    !isRecord(values)
  ) {
    return null;
  }
  // Re-run the whitelist so a hand-edited or older payload cannot bring back
  // a field (or an avatar URL) that is never saved.
  const safeValues = pickOnboardingDraftValues(
    values as Partial<ProfileFormValues>
  );
  if (Object.keys(safeValues).length === 0 && step === 0) return null;
  return {
    version: ONBOARDING_DRAFT_VERSION,
    step,
    values: safeValues,
    savedAt: typeof savedAt === 'number' ? savedAt : 0,
  };
}

export function loadOnboardingDraft(
  userId: OnboardingDraftUserId | null | undefined,
  role: OnboardingRole
): OnboardingDraft | null {
  const key = getOnboardingDraftKey(userId, role);
  const storage = getStorage();
  if (!key || !storage) return null;

  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;

  const parsed = parseDraft(raw);
  // Older than the TTL (or no usable `savedAt`): stale personal data, drop it.
  const draft =
    parsed && Date.now() - parsed.savedAt <= ONBOARDING_DRAFT_TTL_MS
      ? parsed
      : null;
  if (!draft) {
    // Unreadable, wrong version, wrong shape or expired: drop it.
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage errors.
    }
  }
  return draft;
}

/**
 * Lets the draft of this user and role be written again. A draft cleared by
 * 完成建立 stays cleared while the finished page is still mounted (its
 * pending debounced save must not bring it back); the next onboarding page
 * calls this on mount.
 */
export function resumeOnboardingDraftSaving(
  userId: OnboardingDraftUserId | null | undefined,
  role: OnboardingRole
): void {
  const key = getOnboardingDraftKey(userId, role);
  if (key) suppressedKeys.delete(key);
}

export function saveOnboardingDraft(
  userId: OnboardingDraftUserId | null | undefined,
  role: OnboardingRole,
  input: { step: number; values: Partial<ProfileFormValues> }
): boolean {
  const key = getOnboardingDraftKey(userId, role);
  const storage = getStorage();
  if (!key || !storage || suppressedKeys.has(key)) return false;

  const draft: OnboardingDraft = {
    version: ONBOARDING_DRAFT_VERSION,
    step: Math.max(0, Math.floor(input.step) || 0),
    values: pickOnboardingDraftValues(input.values),
    savedAt: Date.now(),
  };
  try {
    storage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    // Quota exceeded or storage blocked: the draft is a convenience only.
    return false;
  }
}

/** Removes one draft and blocks saves until `resumeOnboardingDraftSaving`. */
export function clearOnboardingDraft(
  userId: OnboardingDraftUserId | null | undefined,
  role: OnboardingRole
): void {
  const key = getOnboardingDraftKey(userId, role);
  if (!key) return;
  suppressedKeys.add(key);
  try {
    getStorage()?.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Removes the drafts (any role, any schema version) that belong to a user id
 * other than `userId`. Called when someone signs in, so a draft left behind by
 * an expired session never stays readable on the browser of the next account.
 */
export function clearOnboardingDraftsExceptUser(
  userId: OnboardingDraftUserId | null | undefined
): void {
  if (!isValidUserId(userId)) return;
  const storage = getStorage();
  if (!storage) return;
  const keep = String(userId).trim();
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key?.startsWith(ONBOARDING_DRAFT_NAMESPACE)) continue;
      // `<namespace>v<version>:<userId>:<role>`
      const match = /^v\d+:(.+):(?:mentee|mentor)$/.exec(
        key.slice(ONBOARDING_DRAFT_NAMESPACE.length)
      );
      if (!match || match[1] !== keep) keys.push(key);
    }
    for (const key of keys) {
      suppressedKeys.add(key);
      storage.removeItem(key);
    }
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Removes every onboarding draft in this browser (all users and roles, any
 * schema version). Called by logout and account deletion.
 */
export function clearAllOnboardingDrafts(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(ONBOARDING_DRAFT_NAMESPACE)) keys.push(key);
    }
    for (const key of keys) {
      suppressedKeys.add(key);
      storage.removeItem(key);
    }
  } catch {
    // Ignore storage errors.
  }
}
