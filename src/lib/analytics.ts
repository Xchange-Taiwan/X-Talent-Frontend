/**
 * Frontend Behavior Analytics
 *
 * Unified analytics layer that dispatches to both:
 *   - Google Analytics 4 (page_view, scroll_depth, button_click, funnel events via gtag / dataLayer)
 *   - Microsoft Clarity  (session replay, heatmaps, custom events, session tags)
 *
 * Strictly enforces zero-PII guardrails: Email, real names, passwords, OAuth codes,
 * phone/mailto URIs, free-text search queries, and authentication tokens are stripped
 * from URLs, page titles, and event metadata before leaving the application layer.
 */

import type { ClarityFunction, ClarityMetadataPayload } from '@/types/clarity';

export const ANALYTICS_FEATURES = [
  'auth',
  'onboarding',
  'mentor_pool',
  'profile',
  'favorites',
  'reservation',
  'feedback',
  'performance',
  'navigation',
  'engagement',
] as const;

export type AnalyticsFeature = (typeof ANALYTICS_FEATURES)[number];

export const ANALYTICS_USER_ROLES = ['mentee', 'mentor', 'guest'] as const;
export type AnalyticsUserRole = (typeof ANALYTICS_USER_ROLES)[number];

export const ANALYTICS_AUTH_METHODS = ['Google', 'Email'] as const;
export type AnalyticsAuthMethod = (typeof ANALYTICS_AUTH_METHODS)[number];

export interface AnalyticsUserContext {
  /** Internal opaque User ID from NextAuth session.user.id (NEVER email, name, or token); null clears GA4 user_id */
  userId: string | number | null | undefined;
  /** Resolved platform role attached to GA4 config & events */
  userRole?: AnalyticsUserRole | null;
}

export interface SetAnalyticsUserContextOptions {
  /** Explicit GA4 Measurement ID override (defaults to active AnalyticsBootstrap ID or NEXT_PUBLIC_GA_ID) */
  gaId?: string;
}

export const SCROLL_DEPTH_THRESHOLDS = [25, 50, 75, 100] as const;
export type ScrollDepthThreshold = (typeof SCROLL_DEPTH_THRESHOLDS)[number];

export interface AnalyticsEvent {
  /** Snake_case event name, e.g. 'login', 'sign_up', 'reservation_booking_confirmed' */
  name: string;
  /** Feature domain for grouping */
  feature?: AnalyticsFeature;
  /** Non-PII metadata (counts, status strings, step numbers — NEVER user content) */
  metadata?: Record<string, string | number | boolean>;
}

export interface TrackEventOptions {
  /** Skip sending to Microsoft Clarity (useful for high-frequency performance or scroll metrics) */
  skipClarity?: boolean;
}

export interface TrackPageViewOptions {
  /** Explicit page title override (still subject to PII/route sanitization) */
  title?: string;
  /** Explicit origin override (defaults to window.location.origin on client) */
  origin?: string;
}

export interface ButtonClickParams {
  /** Stable snake_case identifier for the clicked button/link, e.g. 'header_signin' */
  buttonId: string;
  /** Optional custom snake_case GA4 event name (defaults to 'button_click') */
  eventName?: string;
  /** UI placement/section where the button lives, e.g. 'header', 'hero', 'footer' */
  location?: string;
  /** Optional target URL or pathname for navigation buttons/links */
  destination?: string;
  /** Optional feature domain */
  feature?: AnalyticsFeature;
  /** Additional non-PII scalar attributes */
  metadata?: Record<string, string | number | boolean>;
}

const VALID_ANALYTICS_FEATURES: ReadonlySet<string> = new Set<string>(
  ANALYTICS_FEATURES
);
const VALID_ANALYTICS_USER_ROLES: ReadonlySet<string> = new Set<string>(
  ANALYTICS_USER_ROLES
);

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/i;
const CLARITY_PROJECT_ID_PATTERN = /^[a-z0-9]{4,32}$/i;
const VALID_EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]{1,48}$/;
const VALID_PARAM_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
const SAFE_INTERNAL_USER_ID_PATTERN = /^(?=.*[A-Za-z0-9])[A-Za-z0-9_-]{1,64}$/;
const FORBIDDEN_USER_ID_VALUE_PATTERN =
  /^(?:0+|null|undefined|nan|true|false|none|guest|anonymous|eyJ[A-Za-z0-9_-]{8,}|.*(?:access[_-]?token|refresh[_-]?token|id[_-]?token|session[_-]?token|csrf[_-]?token|bearer|secret|password).*)$/i;

const PII_KEY_PATTERN =
  /^(?:e[-_]?mail|user[-_]?email|password|passwd|pwd|.*token.*|secret|authorization|auth[-_]?code|code|state|cookie|phone|mobile|tel|name|user[-_]?name|full[-_]?name|first[-_]?name|last[-_]?name|real[-_]?name|display[-_]?name|q|query|search|search[-_]?pattern|keyword)$/i;

const SENSITIVE_QUERY_PARAM_PATTERN =
  /^(?:e[-_]?mail|password|passwd|pwd|.*token.*|secret|code|state|session|auth|phone|mobile|tel|name|user[-_]?name|full[-_]?name|first[-_]?name|last[-_]?name|real[-_]?name|display[-_]?name|q|query|search|search[-_]?pattern|keyword)$/i;

/**
 * Mentor-pool filter query keys (`filter_skills`, `filter_topics`, ...) carry
 * untrusted free text from shared URLs, so analytics URLs drop every
 * `filter_` / `filter-` key. The product URL itself is untouched (X-Tracker #1047).
 */
const FILTER_QUERY_KEY_PATTERN = /^filter[-_]/i;

const EMAIL_VALUE_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const JWT_VALUE_PATTERN =
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/;
const BEARER_VALUE_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/i;
const DISALLOWED_VALUE_SCHEME_PATTERN =
  /^(?:javascript|data|vbscript|mailto|tel|sms):/i;
const URI_SCHEME_PREFIX_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

const PROFILE_EDIT_PATH_PATTERN =
  /^\/profile\/(?!card(?:\/|$))[^/]+\/edit(?:\/|$)/;
const PROFILE_DETAIL_PATH_PATTERN = /^\/profile\/(?!card(?:\/|$))[^/]+(?:\/|$)/;
const MENTOR_PROFILE_TITLE_PATTERN = /-\s*導師專業背景(?:\s*\|\s*.*)?$/;

const INTERNAL_RELATIVE_PATH_ORIGIN = 'https://xtalent.local';
const BACKSLASH_CHAR = String.fromCharCode(92);
const MAX_NESTED_URL_SANITIZE_DEPTH = 3;
const MAX_URI_DECODE_PASSES = 3;

const CLARITY_SAFE_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

const CLARITY_PLAYBACK_URL_DIAGNOSTIC_EVENTS: ReadonlySet<string> = new Set([
  'mentor_no_available_slots',
  'auth_gate_triggered',
  'mentor_search_zero_results',
  'booking_submit_failed',
  'auth_flow_failed',
  'form_validation_failed',
]);

const CLARITY_AUTO_UPGRADE_EVENTS: ReadonlySet<string> = new Set([
  'booking_submit_failed',
  'auth_flow_failed',
  'form_validation_failed',
]);

const SAFE_FORM_VALIDATION_FIELD_MAP: Readonly<Record<string, string>> = {
  name: 'profile_name',
  avatar: 'avatar',
  avatarFile: 'avatar',
  about: 'about',
  have_topic: 'have_topic',
  have_skill: 'have_skill',
  location: 'location',
  years_of_experience: 'years_of_experience',
  industry: 'industry',
  want_position: 'want_position',
  want_skill: 'want_skill',
  want_topic: 'want_topic',
  work_experiences: 'work_experiences',
  experiences: 'work_experiences',
  educations: 'educations',
  links: 'links',
  personal_statement: 'personal_statement',
  language: 'language',
};

export type FormValidationFormId =
  'profile_edit' | 'mentor_onboarding' | 'mentee_onboarding';

export interface TrackFormValidationFailedInput {
  feature: 'profile' | 'onboarding';
  formId: FormValidationFormId;
  invalidKeys: readonly string[];
  step?: number;
}

let configuredGaTargetsByFn = new WeakMap<object, Set<string>>();
let configuredClarityTargetsByFn = new WeakMap<object, Set<string>>();
let lastSyncedUserKeyByTarget = new WeakMap<object, Map<string, string>>();
let createdClarityStubs = new WeakSet<object>();
let registeredMetadataByClarityFn = new WeakSet<object>();
let lastIdentifiedClarityUserByFn = new WeakMap<object, string>();

let activeGaMeasurementId: string | null = null;
let activeClarityProjectId: string | null = null;
let activeClaritySessionUrl: string | null = null;
let currentAnalyticsUserId: string | null = null;
let currentAnalyticsUserRole: AnalyticsUserRole | null = null;

/**
 * Safe GA page context owned by `gtag('set')` (X-Tracker #1047). `config` no
 * longer carries page fields, so a later identity `config` cannot reset them,
 * and gtag.js events that bypass `dispatchGa4Event` read these defaults
 * instead of the raw `location.href` / `document.referrer`.
 */
interface GaPageContext {
  pathname: string;
  page_location: string;
  page_path: string;
  page_referrer: string;
}

let currentGaPageContext: GaPageContext | null = null;

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function unwrapPercentEncoding(
  value: string,
  maxPasses = MAX_URI_DECODE_PASSES
): string {
  let current = value;
  for (let i = 0; i < maxPasses; i++) {
    const next = safeDecodeURIComponent(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

function isRootRelativeInternalPath(value: string): boolean {
  return (
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes(BACKSLASH_CHAR)
  );
}

function parseAllowlistedAnalyticsUrl(
  rawUrlOrPath: string
): { parsed: URL; isAbsolute: boolean } | null {
  const trimmed = rawUrlOrPath.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('//') ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return null;
  }

  if (isRootRelativeInternalPath(trimmed)) {
    try {
      const parsed = new URL(trimmed, INTERNAL_RELATIVE_PATH_ORIGIN);
      if (
        parsed.origin !== INTERNAL_RELATIVE_PATH_ORIGIN ||
        (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
      ) {
        return null;
      }
      return { parsed, isAbsolute: false };
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return { parsed, isAbsolute: true };
  } catch {
    return null;
  }
}

export function isValidGaMeasurementId(
  rawGaId: string | null | undefined
): rawGaId is string {
  if (typeof rawGaId !== 'string') return false;
  return GA_MEASUREMENT_ID_PATTERN.test(rawGaId.trim());
}

/**
 * Allowlist validation for Microsoft Clarity project IDs (alphanumeric token, 4–32 chars).
 * Rejects empty strings, hyphens, path segments, quotes, or script injection payloads.
 */
export function isValidClarityProjectId(
  rawClarityId: string | null | undefined
): rawClarityId is string {
  if (typeof rawClarityId !== 'string') return false;
  return CLARITY_PROJECT_ID_PATTERN.test(rawClarityId.trim());
}

/**
 * Allowlist validation for analytics URLs: accepts only internal root-relative paths
 * (`/foo`, never protocol-relative `//` or `/`) or explicit `http:` / `https:` URLs.
 * Rejects `javascript:`, `data:`, `vbscript:`, `mailto:`, `tel:`, `#`, and malformed URIs.
 */
export function isAllowedAnalyticsUrl(rawUrlOrPath: string): boolean {
  return parseAllowlistedAnalyticsUrl(rawUrlOrPath) !== null;
}

export function isUserProfilePath(pathOrUrl: string): boolean {
  const pathnameOnly = (pathOrUrl.split('?')[0] ?? '/').split('#')[0] ?? '/';
  return (
    PROFILE_EDIT_PATH_PATTERN.test(pathnameOnly) ||
    PROFILE_DETAIL_PATH_PATTERN.test(pathnameOnly)
  );
}

export function containsSensitiveValue(value: string): boolean {
  const trimmed = value.trim();
  return (
    EMAIL_VALUE_PATTERN.test(trimmed) ||
    JWT_VALUE_PATTERN.test(trimmed) ||
    BEARER_VALUE_PATTERN.test(trimmed) ||
    DISALLOWED_VALUE_SCHEME_PATTERN.test(trimmed)
  );
}

export function isAnalyticsUserRole(
  value: unknown
): value is AnalyticsUserRole {
  return typeof value === 'string' && VALID_ANALYTICS_USER_ROLES.has(value);
}

/**
 * Validates and normalizes an internal opaque User ID for GA4 `user_id`.
 * Rejects emails, real names (spaces / non-ASCII), JWTs, tokens, URI schemes, or empty values.
 */
export function sanitizeAnalyticsUserId(
  rawUserId: string | number | null | undefined
): string | null {
  if (typeof rawUserId === 'number') {
    if (!Number.isSafeInteger(rawUserId) || rawUserId <= 0) return null;
    return String(rawUserId);
  }
  if (typeof rawUserId !== 'string') return null;

  const trimmed = rawUserId.trim();
  if (!trimmed) return null;

  const fullyDecoded = unwrapPercentEncoding(trimmed);
  if (
    !SAFE_INTERNAL_USER_ID_PATTERN.test(trimmed) ||
    FORBIDDEN_USER_ID_VALUE_PATTERN.test(trimmed) ||
    FORBIDDEN_USER_ID_VALUE_PATTERN.test(fullyDecoded) ||
    containsSensitiveValue(trimmed) ||
    containsSensitiveValue(fullyDecoded)
  ) {
    return null;
  }

  return trimmed;
}

/**
 * Resolves the canonical `AnalyticsUserRole` (`'mentor' | 'mentee' | 'guest'`)
 * from a NextAuth session user or backend profile summary.
 */
export function resolveAnalyticsUserRole(
  user?: {
    id?: string | number | null;
    user_id?: string | number | null;
    isMentor?: boolean | null;
    is_mentor?: boolean | null;
  } | null
): AnalyticsUserRole {
  if (!user) return 'guest';
  const safeId =
    sanitizeAnalyticsUserId(user.id) ?? sanitizeAnalyticsUserId(user.user_id);
  if (!safeId) return 'guest';
  return (user.isMentor ?? user.is_mentor) ? 'mentor' : 'mentee';
}

/**
 * Strips any PII keys (email, name, token, password, phone, free-text query, OAuth code/state)
 * and drops string values that match email, JWT, Bearer token, or disallowed URI scheme patterns.
 */
export function sanitizeAnalyticsMetadata(
  metadata?: Record<string, string | number | boolean>
): Record<string, string | number | boolean> {
  if (!metadata) return {};

  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(metadata)) {
    const trimmedKey = key.trim();
    if (!trimmedKey || PII_KEY_PATTERN.test(trimmedKey)) {
      continue;
    }
    const lowerKey = trimmedKey.toLowerCase();
    if (lowerKey === 'user_id') {
      const safeUid =
        typeof value === 'string' || typeof value === 'number'
          ? sanitizeAnalyticsUserId(value)
          : null;
      if (safeUid) {
        clean.user_id = safeUid;
      }
      continue;
    }
    if (lowerKey === 'user_role') {
      if (isAnalyticsUserRole(value)) {
        clean.user_role = value;
      }
      continue;
    }
    if (typeof value === 'string') {
      const fullyDecoded = unwrapPercentEncoding(value);
      if (
        containsSensitiveValue(value) ||
        containsSensitiveValue(fullyDecoded)
      ) {
        continue;
      }
      clean[trimmedKey] = value;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[trimmedKey] = value;
    } else if (typeof value === 'boolean') {
      clean[trimmedKey] = value;
    }
  }
  return clean;
}

function sanitizeUrlInternal(rawUrlOrPath: string, depth: number): string {
  const allowlisted = parseAllowlistedAnalyticsUrl(rawUrlOrPath);
  if (!allowlisted) return '/';

  const { parsed, isAbsolute } = allowlisted;
  const decodedPathname = unwrapPercentEncoding(parsed.pathname || '/');
  if (
    containsSensitiveValue(parsed.pathname) ||
    containsSensitiveValue(decodedPathname)
  ) {
    return isAbsolute ? `${parsed.origin}/` : '/';
  }

  const safeParams = new URLSearchParams();
  parsed.searchParams.forEach((val, key) => {
    if (
      SENSITIVE_QUERY_PARAM_PATTERN.test(key) ||
      FILTER_QUERY_KEY_PATTERN.test(key)
    ) {
      return;
    }

    const trimmedVal = val.trim();
    const fullyDecoded = unwrapPercentEncoding(trimmedVal).trim();
    const slashBackslashPrefix = `/${BACKSLASH_CHAR}`;

    if (
      trimmedVal.startsWith('//') ||
      fullyDecoded.startsWith('//') ||
      trimmedVal.startsWith(slashBackslashPrefix) ||
      fullyDecoded.startsWith(slashBackslashPrefix)
    ) {
      return;
    }

    const nestedCandidate = isRootRelativeInternalPath(trimmedVal)
      ? trimmedVal
      : isRootRelativeInternalPath(fullyDecoded)
        ? fullyDecoded
        : null;

    if (nestedCandidate !== null) {
      if (depth >= MAX_NESTED_URL_SANITIZE_DEPTH) {
        // Fail-closed when nested callback URL exceeds max recursion depth
        return;
      }
      safeParams.append(key, sanitizeUrlInternal(nestedCandidate, depth + 1));
      return;
    }

    const schemeCandidate = URI_SCHEME_PREFIX_PATTERN.test(trimmedVal)
      ? trimmedVal
      : URI_SCHEME_PREFIX_PATTERN.test(fullyDecoded)
        ? fullyDecoded
        : null;

    if (schemeCandidate !== null) {
      if (!isAllowedAnalyticsUrl(schemeCandidate)) {
        // Reject javascript:, data:, vbscript:, mailto:, tel:, sms:, etc.
        return;
      }
      if (depth >= MAX_NESTED_URL_SANITIZE_DEPTH) {
        return;
      }
      safeParams.append(key, sanitizeUrlInternal(schemeCandidate, depth + 1));
      return;
    }

    if (
      containsSensitiveValue(trimmedVal) ||
      containsSensitiveValue(fullyDecoded)
    ) {
      return;
    }

    safeParams.append(key, val);
  });

  const query = safeParams.toString();
  const pathWithQuery = `${parsed.pathname || '/'}${query ? `?${query}` : ''}`;
  return isAbsolute ? `${parsed.origin}${pathWithQuery}` : pathWithQuery;
}

/**
 * Sanitizes a URL or path for GA4 reporting by enforcing an explicit `http:` / `https:`
 * and single-leading-`/` allowlist, stripping hash fragments, redacting sensitive path
 * segments, and recursively scrubbing nested `callbackUrl` query parameters.
 */
export function sanitizeUrlForAnalytics(rawUrlOrPath: string): string {
  return sanitizeUrlInternal(rawUrlOrPath, 0);
}

/**
 * Ensures dynamic user/mentor profile titles (e.g. "<Name> - 導師專業背景" or "<Name>")
 * never leak real user names to GA4 `page_title`.
 */
export function resolveSafePageTitle(
  cleanPath: string,
  rawTitle?: string
): string {
  const pathnameOnly = cleanPath.split('?')[0] ?? '/';
  if (PROFILE_EDIT_PATH_PATTERN.test(pathnameOnly)) {
    return 'Profile Edit';
  }
  if (PROFILE_DETAIL_PATH_PATTERN.test(pathnameOnly)) {
    return 'User Profile';
  }

  const candidate = (rawTitle ?? '').trim();
  if (MENTOR_PROFILE_TITLE_PATTERN.test(candidate)) {
    return 'User Profile';
  }
  if (!candidate || containsSensitiveValue(candidate)) {
    return 'X-Talent';
  }
  return candidate;
}

/**
 * `page_referrer` contract (X-Tracker #1047): an allowed http(s) or internal
 * URL is sanitized like any analytics URL; an empty or disallowed value
 * becomes an explicit empty string (never `'/'`), so it is not mistaken for
 * the site root and gtag.js has an explicit value instead of the raw referrer.
 */
function resolveSafeReferrer(rawReferrer: string): string {
  if (!rawReferrer || !isAllowedAnalyticsUrl(rawReferrer)) {
    return '';
  }
  return sanitizeUrlForAnalytics(rawReferrer);
}

function pushGaPageContextSet(context: GaPageContext): void {
  const setParams = {
    page_location: context.page_location,
    page_referrer: context.page_referrer,
  };
  if (typeof window.gtag === 'function') {
    window.gtag('set', setParams);
  } else {
    pushGtagArguments('set', setParams);
  }
}

function syncGaPageContextInternal(forcePush: boolean): GaPageContext | null {
  if (typeof window === 'undefined') return null;

  const pathname = window.location?.pathname || '/';
  const pagePath = sanitizeUrlForAnalytics(
    `${pathname}${window.location?.search ?? ''}`
  );
  const rawHref = window.location?.href ?? '';
  const pageLocation =
    rawHref && isAllowedAnalyticsUrl(rawHref)
      ? sanitizeUrlForAnalytics(rawHref)
      : pagePath;

  const previous = currentGaPageContext;
  // First view of this document: sanitized document.referrer. A new pathname
  // (virtual page): the previous safe location. Query-only change: unchanged.
  const pageReferrer = !previous
    ? resolveSafeReferrer(
        typeof document !== 'undefined' ? (document.referrer ?? '') : ''
      )
    : previous.pathname !== pathname
      ? previous.page_location
      : previous.page_referrer;

  const next: GaPageContext = {
    pathname,
    page_location: pageLocation,
    page_path: pagePath,
    page_referrer: pageReferrer,
  };
  const changed =
    !previous ||
    previous.page_location !== next.page_location ||
    previous.page_referrer !== next.page_referrer;
  currentGaPageContext = next;

  if (activeGaMeasurementId && (changed || forcePush)) {
    pushGaPageContextSet(next);
  }
  return next;
}

/**
 * Syncs the safe GA page context (`page_location`, `page_referrer`) with the
 * current browser URL and, once GA4 is initialized, queues `gtag('set')` when
 * it changed. Independent of session resolution and `page_view` de-duplication:
 * call it on every SPA URL change, including query-only changes (X-Tracker #1047).
 */
export function syncGaPageContext(): void {
  syncGaPageContextInternal(false);
}

function resolveDefaultGaPageContext(): {
  page_location?: string;
  page_title?: string;
} {
  const context = syncGaPageContextInternal(false);
  if (!context) return {};

  const cleanPath = sanitizeUrlForAnalytics(context.pathname);
  const rawTitle = typeof document !== 'undefined' ? document.title : undefined;
  const safeTitle = resolveSafePageTitle(cleanPath, rawTitle);

  return {
    page_location: context.page_location,
    page_title: safeTitle,
  };
}

const GA_URL_PAYLOAD_FIELDS = ['page_location', 'page_path', 'link_url'];

/**
 * Last line of defence before GA (X-Tracker #1047): URL fields that callers
 * may pass through metadata are sanitized again, so no caller can bypass the
 * filter-key and sensitive-value rules. Applies to gtag and dataLayer alike.
 */
function sanitizeGaUrlPayloadFields(
  payload: Record<string, string | number | boolean>
): void {
  for (const field of GA_URL_PAYLOAD_FIELDS) {
    const value = payload[field];
    if (value === undefined) continue;
    if (typeof value === 'string' && isAllowedAnalyticsUrl(value)) {
      payload[field] = sanitizeUrlForAnalytics(value);
    } else {
      delete payload[field];
    }
  }
  if (payload.page_referrer !== undefined) {
    payload.page_referrer = resolveSafeReferrer(String(payload.page_referrer));
  }
}

function resolveConfiguredGaId(explicitGaId?: string): string | null {
  if (isValidGaMeasurementId(explicitGaId)) {
    return explicitGaId.trim();
  }
  if (activeGaMeasurementId && isValidGaMeasurementId(activeGaMeasurementId)) {
    return activeGaMeasurementId;
  }
  const envGaId = process.env.NEXT_PUBLIC_GA_ID?.trim();
  if (isValidGaMeasurementId(envGaId)) {
    return envGaId;
  }
  return null;
}

/**
 * Initializes the client-side `window.dataLayer` and `window.gtag` command queue
 * without inline `<script>` string concatenation, disabling automatic `page_view`
 * so `PageViewTracker` remains the single source of truth for initial and SPA views.
 */
export function initGa4(gaId: string): boolean {
  if (typeof window === 'undefined') return false;
  const trimmedId = gaId.trim();
  if (!isValidGaMeasurementId(trimmedId)) return false;

  activeGaMeasurementId = trimmedId;

  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }

  let configuredTargets = configuredGaTargetsByFn.get(window.gtag);
  if (!configuredTargets) {
    configuredTargets = new Set<string>();
    configuredGaTargetsByFn.set(window.gtag, configuredTargets);
  }

  if (!configuredTargets.has(trimmedId)) {
    configuredTargets.add(trimmedId);
    window.gtag('js', new Date());
    // Page fields live in `set` only (X-Tracker #1047): `config` outranks
    // `set`, so a page field here would shadow later SPA updates.
    syncGaPageContextInternal(true);
    window.gtag('config', trimmedId, {
      send_page_view: false,
      ...(currentAnalyticsUserId ? { user_id: currentAnalyticsUserId } : {}),
      ...(currentAnalyticsUserRole
        ? { user_role: currentAnalyticsUserRole }
        : {}),
    });
  }

  return true;
}

/**
 * Builds a validated Microsoft Clarity session replay URL from Clarity's `metadata`
 * callback payload. Returns `null` if any identifier is missing or fails strict
 * character allowlisting (`^[a-zA-Z0-9_-]{1,64}$`).
 */
export function buildSafeClarityPlaybackUrl(
  payload: ClarityMetadataPayload | null | undefined
): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const { projectId, userId, sessionId } = payload;
  if (
    typeof projectId !== 'string' ||
    typeof userId !== 'string' ||
    typeof sessionId !== 'string' ||
    !CLARITY_SAFE_TOKEN_PATTERN.test(projectId) ||
    !CLARITY_SAFE_TOKEN_PATTERN.test(userId) ||
    !CLARITY_SAFE_TOKEN_PATTERN.test(sessionId)
  ) {
    return null;
  }
  return `https://clarity.microsoft.com/player/${projectId}/${userId}/${sessionId}`;
}

/**
 * Returns the latest validated Clarity playback URL captured from Clarity `metadata`, if any.
 */
export function getActiveClarityPlaybackUrl(): string | null {
  return activeClaritySessionUrl;
}

/**
 * Idempotently registers `window.clarity('metadata', callback, false)` on the
 * current `window.clarity` function to capture the active Clarity playback URL.
 */
export function registerClarityMetadataListener(): boolean {
  const clarity = getClarity();
  if (!clarity) return false;
  if (registeredMetadataByClarityFn.has(clarity)) return true;

  registeredMetadataByClarityFn.add(clarity);
  clarity(
    'metadata',
    (data) => {
      const safeUrl = buildSafeClarityPlaybackUrl(data);
      if (safeUrl) {
        activeClaritySessionUrl = safeUrl;
      }
    },
    false
  );
  return true;
}

/**
 * Prioritizes retention of the current Clarity session recording for key conversions or failures.
 * Validates `reason` against a strict token allowlist and zero-PII guardrails before invoking `upgrade`.
 */
export function upgradeClaritySession(reason: string): void {
  if (typeof reason !== 'string') return;
  const trimmed = reason.trim();
  if (
    !CLARITY_SAFE_TOKEN_PATTERN.test(trimmed) ||
    PII_KEY_PATTERN.test(trimmed) ||
    containsSensitiveValue(trimmed)
  ) {
    return;
  }
  const clarity = getClarity();
  if (!clarity) return;
  clarity('upgrade', trimmed);
}

/**
 * Initializes the client-side `window.clarity` command queue (`window.clarity.q`)
 * without inline `<script>` interpolation so mount-time `trackEvent` / `setAnalyticsTag`
 * calls are buffered in `window.clarity.q` before external `clarity.ms/tag/<id>` loads.
 */
export function initClarity(clarityId: string): boolean {
  if (typeof window === 'undefined') return false;
  const trimmedId = clarityId.trim();
  if (!isValidClarityProjectId(trimmedId)) return false;

  activeClarityProjectId = trimmedId;

  if (typeof window.clarity !== 'function') {
    const clarityStub: ClarityFunction = function clarity() {
      const queue = clarityStub.q ?? [];
      clarityStub.q = queue;
      // eslint-disable-next-line prefer-rest-params
      queue.push(arguments);
    };
    clarityStub.q = [];
    createdClarityStubs.add(clarityStub);
    window.clarity = clarityStub;
  } else if (!Array.isArray(window.clarity.q)) {
    window.clarity.q = [];
  }

  let configuredTargets = configuredClarityTargetsByFn.get(window.clarity);
  if (!configuredTargets) {
    configuredTargets = new Set<string>();
    configuredClarityTargetsByFn.set(window.clarity, configuredTargets);
  }

  if (!configuredTargets.has(trimmedId)) {
    configuredTargets.add(trimmedId);
    if (currentAnalyticsUserRole) {
      setAnalyticsTag('user_role', currentAnalyticsUserRole);
    }
    if (
      currentAnalyticsUserId &&
      lastIdentifiedClarityUserByFn.get(window.clarity) !==
        currentAnalyticsUserId
    ) {
      lastIdentifiedClarityUserByFn.set(window.clarity, currentAnalyticsUserId);
      window.clarity('identify', currentAnalyticsUserId);
    }
  }

  if (!createdClarityStubs.has(window.clarity)) {
    registerClarityMetadataListener();
  }

  return true;
}

/**
 * Returns the currently active Clarity project ID initialized by `initClarity`, if any.
 */
export function getActiveClarityProjectId(): string | null {
  return activeClarityProjectId;
}

function getClarity(): ClarityFunction | undefined {
  if (typeof window === 'undefined') return undefined;
  const fn = window.clarity;
  return typeof fn === 'function' ? fn : undefined;
}

function pushGtagArguments(
  command: 'config',
  targetId: string,
  configParams: Record<string, unknown>
): void;
function pushGtagArguments(
  command: 'set',
  setParams: Record<string, unknown>
): void;
function pushGtagArguments(): void {
  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }
  // gtag.js processes command tuples queued in `window.dataLayer` only when pushed
  // as `IArguments` (`arguments`), ignoring plain Array literals.
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

function hasAlreadySyncedTarget(
  target: object,
  gaTargetKey: string,
  syncValue: string
): boolean {
  let perGaMap = lastSyncedUserKeyByTarget.get(target);
  if (!perGaMap) {
    perGaMap = new Map<string, string>();
    lastSyncedUserKeyByTarget.set(target, perGaMap);
  }
  if (perGaMap.get(gaTargetKey) === syncValue) {
    return true;
  }
  perGaMap.set(gaTargetKey, syncValue);
  return false;
}

/**
 * Synchronizes the authenticated (or guest/logged-out) user identity and role with GA4:
 * - On login: sets `gtag('config', gaId, { send_page_view: false, user_id, user_role })`
 *   and attaches `user_id` + `user_role` to all subsequent events.
 * - On logout (`userId: null`): dispatches `user_id: null` and `user_role: 'guest'`
 *   to clear GA4's active User-ID and prevents stale `user_id` from attaching to events.
 */
export function setAnalyticsUserContext(
  context: AnalyticsUserContext,
  options?: SetAnalyticsUserContextOptions
): void {
  const safeUserId = sanitizeAnalyticsUserId(context.userId);
  const resolvedRole: AnalyticsUserRole | null = safeUserId
    ? isAnalyticsUserRole(context.userRole) && context.userRole !== 'guest'
      ? context.userRole
      : 'mentee'
    : context.userRole === null
      ? null
      : 'guest';

  currentAnalyticsUserId = safeUserId;
  currentAnalyticsUserRole = resolvedRole;

  if (typeof window === 'undefined') return;

  const gaId = resolveConfiguredGaId(options?.gaId);
  const gaTargetKey = gaId ?? 'default';
  const syncValue = `${safeUserId ?? 'null'}|${resolvedRole ?? 'null'}`;

  if (typeof window.gtag === 'function') {
    if (!hasAlreadySyncedTarget(window.gtag, gaTargetKey, syncValue)) {
      if (gaId) {
        window.gtag('config', gaId, {
          send_page_view: false,
          user_id: safeUserId,
          ...(resolvedRole ? { user_role: resolvedRole } : {}),
        });
      } else {
        window.gtag('set', {
          user_id: safeUserId,
          ...(resolvedRole ? { user_role: resolvedRole } : {}),
        });
      }
    }
  } else {
    if (!Array.isArray(window.dataLayer)) {
      window.dataLayer = [];
    }
    if (!hasAlreadySyncedTarget(window.dataLayer, gaTargetKey, syncValue)) {
      if (gaId) {
        pushGtagArguments('config', gaId, {
          send_page_view: false,
          user_id: safeUserId,
          ...(resolvedRole ? { user_role: resolvedRole } : {}),
        });
      } else {
        pushGtagArguments('set', {
          user_id: safeUserId,
          ...(resolvedRole ? { user_role: resolvedRole } : {}),
        });
      }
    }
  }

  if (resolvedRole) {
    setAnalyticsTag('user_role', resolvedRole);
  }

  if (!safeUserId) {
    activeClaritySessionUrl = null;
    lastIdentifiedClarityUserByFn = new WeakMap<object, string>();
  }

  const clarity = getClarity();
  if (clarity && safeUserId) {
    if (lastIdentifiedClarityUserByFn.get(clarity) !== safeUserId) {
      lastIdentifiedClarityUserByFn.set(clarity, safeUserId);
      clarity('identify', safeUserId);
    }
  }
}

/**
 * Explicitly clears GA4 `user_id` (`null`) and resets `user_role` to `'guest'`.
 * Call right before `signOut()` so GA4 receives the null clearance before navigation.
 */
export function clearAnalyticsUser(
  options?: SetAnalyticsUserContextOptions
): void {
  setAnalyticsUserContext({ userId: null, userRole: 'guest' }, options);
}

/**
 * Returns a snapshot of the currently active analytics user context.
 */
export function getAnalyticsUserContext(): {
  userId: string | null;
  userRole: AnalyticsUserRole | null;
} {
  return {
    userId: currentAnalyticsUserId,
    userRole: currentAnalyticsUserRole,
  };
}

/**
 * Resets internal module state (intended for test suite isolation).
 */
export function resetAnalyticsUserState(): void {
  activeGaMeasurementId = null;
  activeClarityProjectId = null;
  activeClaritySessionUrl = null;
  currentAnalyticsUserId = null;
  currentAnalyticsUserRole = null;
  configuredGaTargetsByFn = new WeakMap<object, Set<string>>();
  configuredClarityTargetsByFn = new WeakMap<object, Set<string>>();
  lastSyncedUserKeyByTarget = new WeakMap<object, Map<string, string>>();
  createdClarityStubs = new WeakSet<object>();
  registeredMetadataByClarityFn = new WeakSet<object>();
  lastIdentifiedClarityUserByFn = new WeakMap<object, string>();
  currentGaPageContext = null;
}

function dispatchGa4Event(
  eventName: string,
  params: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;

  const payload: Record<string, string | number | boolean> = {
    ...resolveDefaultGaPageContext(),
    ...(currentAnalyticsUserId ? { user_id: currentAnalyticsUserId } : {}),
    user_role: currentAnalyticsUserRole ?? 'guest',
    ...params,
  };
  sanitizeGaUrlPayloadFields(payload);

  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, payload);
    return;
  }

  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }
  window.dataLayer.push({
    event: eventName,
    ...payload,
  });
}

function resolveCurrentPagePath(): string | undefined {
  if (typeof window === 'undefined' || !window.location?.pathname) {
    return undefined;
  }
  return sanitizeUrlForAnalytics(window.location.pathname);
}

/**
 * Tag the current Clarity session with a custom key-value pair.
 * Strictly drops PII keys or sensitive values.
 */
export function setAnalyticsTag(key: string, value: string): void {
  const trimmedKey = key.trim();
  if (
    !trimmedKey ||
    PII_KEY_PATTERN.test(trimmedKey) ||
    containsSensitiveValue(value) ||
    containsSensitiveValue(unwrapPercentEncoding(value))
  ) {
    return;
  }
  const clarity = getClarity();
  if (!clarity) return;
  clarity('set', trimmedKey, value);
}

/**
 * Fire a custom analytics event to both GA4 (`gtag` / `window.dataLayer`) and Clarity.
 *
 * Validates `event.name` against `VALID_EVENT_NAME_PATTERN`, defaults `user_role` to
 * `currentAnalyticsUserRole ?? 'guest'`, and automatically scrubs PII metadata.
 */
export function trackEvent(
  event: AnalyticsEvent,
  options?: TrackEventOptions
): void {
  const trimmedName = typeof event.name === 'string' ? event.name.trim() : '';
  if (!VALID_EVENT_NAME_PATTERN.test(trimmedName)) {
    return;
  }

  const safeMetadata = sanitizeAnalyticsMetadata(event.metadata);
  const effectiveUserRole: AnalyticsUserRole = isAnalyticsUserRole(
    safeMetadata.user_role
  )
    ? safeMetadata.user_role
    : (currentAnalyticsUserRole ?? 'guest');
  const shouldAttachClarityUrl =
    CLARITY_PLAYBACK_URL_DIAGNOSTIC_EVENTS.has(trimmedName) &&
    activeClaritySessionUrl !== null &&
    isAllowedAnalyticsUrl(activeClaritySessionUrl);

  const gaParams: Record<string, string | number | boolean> = {
    ...(event.feature ? { feature: event.feature } : {}),
    user_role: effectiveUserRole,
    ...safeMetadata,
    ...(shouldAttachClarityUrl && activeClaritySessionUrl
      ? { clarity_playback_url: activeClaritySessionUrl }
      : {}),
  };

  dispatchGa4Event(trimmedName, gaParams);

  // Microsoft Clarity — custom event + scrubbed session tags for session replay filtering
  if (!options?.skipClarity) {
    const clarity = getClarity();
    if (clarity) {
      clarity('event', trimmedName);
      if (event.feature) {
        setAnalyticsTag('feature', event.feature);
      }
      setAnalyticsTag('user_role', effectiveUserRole);
      for (const [key, value] of Object.entries(safeMetadata)) {
        const lower = key.toLowerCase();
        if (
          lower === 'user_id' ||
          lower === 'user_role' ||
          lower === 'clarity_playback_url'
        ) {
          continue;
        }
        setAnalyticsTag(key, String(value));
      }
      if (CLARITY_AUTO_UPGRADE_EVENTS.has(trimmedName)) {
        upgradeClaritySession(trimmedName);
      }
    }
  }

  if (process.env.NODE_ENV === 'development') {
    console.debug('[analytics] trackEvent', trimmedName, gaParams, options);
  }
}

/**
 * Tracks client-side form validation stumbles (before any backend mutation occurs)
 * using a strict allowlist of normalized field identifiers so raw user input values,
 * array indices, and custom validation messages can never leak to GA4 or Clarity.
 */
export function trackFormValidationFailed({
  feature,
  formId,
  invalidKeys,
  step,
}: TrackFormValidationFailedInput): void {
  if (!Array.isArray(invalidKeys) || invalidKeys.length === 0) {
    return;
  }

  const normalizedSet = new Set<string>();
  for (const rawKey of invalidKeys) {
    if (typeof rawKey !== 'string') continue;
    const rootSegment = rawKey.trim().split(/[.[]/)[0] ?? '';
    if (!rootSegment) continue;
    const mapped = Object.prototype.hasOwnProperty.call(
      SAFE_FORM_VALIDATION_FIELD_MAP,
      rootSegment
    )
      ? SAFE_FORM_VALIDATION_FIELD_MAP[rootSegment]
      : 'other';
    normalizedSet.add(mapped);
  }

  const normalizedFields = Array.from(normalizedSet);
  const primaryField = normalizedFields[0];
  if (!primaryField) {
    return;
  }

  trackEvent({
    name: 'form_validation_failed',
    feature,
    metadata: {
      form_id: formId,
      primary_field: primaryField,
      invalid_count: normalizedFields.length,
      ...(typeof step === 'number' && Number.isFinite(step) ? { step } : {}),
    },
  });
}

/**
 * Track initial page load and SPA route changes in GA4 via explicit `page_view` events.
 * Works in tandem with `{ send_page_view: false }` initialized by `AnalyticsBootstrap`.
 */
export function trackPageView(
  path: string,
  options?: TrackPageViewOptions
): void {
  if (typeof window === 'undefined') return;

  const cleanPath = sanitizeUrlForAnalytics(path || window.location.pathname);
  const origin = options?.origin ?? window.location?.origin ?? '';
  const pageLocation = origin
    ? sanitizeUrlForAnalytics(`${origin}${cleanPath}`)
    : cleanPath;
  const rawTitle =
    options?.title !== undefined
      ? options.title
      : typeof document !== 'undefined'
        ? document.title
        : undefined;
  const pageTitle = resolveSafePageTitle(cleanPath, rawTitle);

  const payload: Record<string, string | number | boolean> = {
    page_path: cleanPath,
    page_location: pageLocation,
    page_title: pageTitle,
  };

  dispatchGa4Event('page_view', payload);

  if (process.env.NODE_ENV === 'development') {
    console.debug('[analytics] trackPageView', payload);
  }
}

/**
 * Track vertical scroll milestones using a single unified `scroll_depth` GA4 event
 * with the numeric `percent_scrolled` parameter (25 / 50 / 75 / 100).
 */
export function trackScrollDepth(
  percentScrolled: number,
  pagePath?: string
): void {
  if (
    !Number.isFinite(percentScrolled) ||
    percentScrolled <= 0 ||
    percentScrolled > 100
  ) {
    return;
  }

  const resolvedPath = sanitizeUrlForAnalytics(
    pagePath ?? resolveCurrentPagePath() ?? '/'
  );

  trackEvent(
    {
      name: 'scroll_depth',
      feature: 'engagement',
      metadata: {
        percent_scrolled: Math.round(percentScrolled),
        page_path: resolvedPath,
      },
    },
    { skipClarity: true }
  );
}

/**
 * Concise, low-intrusiveness helper for button/CTA click tracking.
 * Emits `button_click` (or a validated custom `eventName`) without leaking user PII.
 */
export function trackButtonClick({
  buttonId,
  eventName,
  location,
  destination,
  feature = 'navigation',
  metadata,
}: ButtonClickParams): void {
  const cleanButtonId = buttonId.trim();
  if (!cleanButtonId || containsSensitiveValue(cleanButtonId)) return;

  const resolvedEventName =
    eventName && VALID_EVENT_NAME_PATTERN.test(eventName.trim())
      ? eventName.trim()
      : 'button_click';

  const currentPath = resolveCurrentPagePath();
  const safeExtra = sanitizeAnalyticsMetadata(metadata);
  const trimmedDest = destination?.trim() ?? '';
  const safeLinkUrl =
    trimmedDest && isAllowedAnalyticsUrl(trimmedDest)
      ? sanitizeUrlForAnalytics(trimmedDest)
      : undefined;

  const mergedMetadata: Record<string, string | number | boolean> = {
    ...safeExtra,
    button_id: cleanButtonId,
    ...(location?.trim() ? { button_location: location.trim() } : {}),
    ...(safeLinkUrl ? { link_url: safeLinkUrl } : {}),
    ...(currentPath ? { page_path: currentPath } : {}),
  };

  trackEvent({
    name: resolvedEventName,
    feature,
    metadata: mergedMetadata,
  });
}

function isAnalyticsFeature(value: string): value is AnalyticsFeature {
  return VALID_ANALYTICS_FEATURES.has(value);
}

function extractDeclarativeParams(
  element: Element
): Record<string, string | number | boolean> {
  const rawParams: Record<string, string | number | boolean> = {};
  const prefix = 'data-analytics-param-';

  for (const attr of Array.from(element.attributes)) {
    if (!attr.name.startsWith(prefix)) continue;
    const rawKey = attr.name
      .slice(prefix.length)
      .replace(/-/g, '_')
      .toLowerCase();
    const val = attr.value.trim();
    if (!val || !VALID_PARAM_KEY_PATTERN.test(rawKey)) continue;
    rawParams[rawKey] = val;
  }

  return sanitizeAnalyticsMetadata(rawParams);
}

/**
 * Extracts declarative `ButtonClickParams` from a DOM click target annotated with
 * `data-analytics-click="<button_id>"` (plus optional `data-analytics-event`,
 * `data-analytics-location`, `data-analytics-feature`, `data-analytics-omit-destination`,
 * and `data-analytics-param-*` business attributes).
 * Returns `null` if no active annotated ancestor exists or if the target/ancestor is disabled.
 */
export function getAnalyticsClickPayloadFromElement(
  target: EventTarget | null
): ButtonClickParams | null {
  if (typeof Element === 'undefined' || !(target instanceof Element)) {
    return null;
  }

  const annotated = target.closest('[data-analytics-click]');
  if (!annotated) return null;

  if (target.closest('[disabled],[aria-disabled="true"]')) {
    return null;
  }

  const buttonId = annotated.getAttribute('data-analytics-click')?.trim() ?? '';
  if (!buttonId || containsSensitiveValue(buttonId)) return null;

  const rawEventName =
    annotated.getAttribute('data-analytics-event')?.trim() ?? '';
  const eventName = VALID_EVENT_NAME_PATTERN.test(rawEventName)
    ? rawEventName
    : undefined;

  const location =
    annotated.getAttribute('data-analytics-location')?.trim() || undefined;
  const rawFeature =
    annotated.getAttribute('data-analytics-feature')?.trim() || '';
  const feature = isAnalyticsFeature(rawFeature) ? rawFeature : undefined;

  const omitDestination =
    annotated.getAttribute('data-analytics-omit-destination') === 'true';
  const anchor =
    annotated instanceof HTMLAnchorElement ? annotated : annotated.closest('a');
  const rawHref = anchor?.getAttribute('href')?.trim() ?? '';
  const destination =
    !omitDestination && isAllowedAnalyticsUrl(rawHref)
      ? sanitizeUrlForAnalytics(rawHref)
      : undefined;

  const metadata = extractDeclarativeParams(annotated);
  const hasMetadata = Object.keys(metadata).length > 0;

  return {
    buttonId,
    ...(eventName ? { eventName } : {}),
    ...(location ? { location } : {}),
    ...(destination ? { destination } : {}),
    ...(feature ? { feature } : {}),
    ...(hasMetadata ? { metadata } : {}),
  };
}
