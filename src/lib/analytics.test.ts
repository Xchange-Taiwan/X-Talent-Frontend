import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ANALYTICS_FEATURES,
  clearAnalyticsUser,
  getActiveClarityProjectId,
  getAnalyticsClickPayloadFromElement,
  getAnalyticsUserContext,
  initClarity,
  initGa4,
  isAllowedAnalyticsUrl,
  isValidClarityProjectId,
  isValidGaMeasurementId,
  registerClarityMetadataListener,
  resetAnalyticsUserState,
  resolveAnalyticsUserRole,
  resolveSafePageTitle,
  sanitizeAnalyticsMetadata,
  sanitizeAnalyticsUserId,
  sanitizeUrlForAnalytics,
  SCROLL_DEPTH_THRESHOLDS,
  setAnalyticsTag,
  setAnalyticsUserContext,
  trackButtonClick,
  trackEvent,
  trackFormValidationFailed,
  trackPageView,
  trackScrollDepth,
  upgradeClaritySession,
} from './analytics';

function isArrayLikeEntry(val: unknown): val is ArrayLike<unknown> {
  return (
    typeof val === 'object' &&
    val !== null &&
    'length' in val &&
    typeof val.length === 'number'
  );
}

function toDataLayerTuple(entry: unknown): unknown[] {
  if (!isArrayLikeEntry(entry)) {
    throw new Error('Expected dataLayer entry to be array-like');
  }
  return Array.from(entry);
}

function clearWindowClarity(): void {
  delete window.clarity;
}

describe('analytics', () => {
  let mockGtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
  let mockClarity: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;

  beforeEach(() => {
    vi.unstubAllGlobals();
    resetAnalyticsUserState();
    mockGtag = vi.fn<(...args: unknown[]) => void>();
    mockClarity = vi.fn<(...args: unknown[]) => void>();
    if (typeof window !== 'undefined') {
      window.gtag = mockGtag;
      window.clarity = mockClarity;
      window.dataLayer = [];
      window.history.replaceState({}, '', '/');
    }
    if (typeof document !== 'undefined') {
      document.title = 'X-Talent | 站在前輩的肩膀上';
    }
  });

  afterEach(() => {
    // Unstub globals BEFORE touching window so SSR tests that stub window=undefined
    // never throw inside afterEach or poison subsequent test cases.
    vi.unstubAllGlobals();
    resetAnalyticsUserState();
    vi.restoreAllMocks();
    if (typeof window !== 'undefined') {
      delete window.gtag;
      window.clarity = undefined;
      delete window.dataLayer;
      window.history.replaceState({}, '', '/');
    }
  });

  describe('initGa4 & configuration', () => {
    it('aligns SCROLL_DEPTH_THRESHOLDS to [25, 50, 75, 100]', () => {
      expect(SCROLL_DEPTH_THRESHOLDS).toEqual([25, 50, 75, 100]);
    });

    it('initializes window.dataLayer and window.gtag queue without inline scripts when GA ID is valid', () => {
      delete window.gtag;
      delete window.dataLayer;
      window.history.replaceState(
        {},
        '',
        '/mentor-pool?token=secret123&filter_skills=frontend'
      );
      document.title = '尋找導師 | XChange Talent Pool';

      expect(isValidGaMeasurementId('G-TEST123456')).toBe(true);
      expect(isValidGaMeasurementId('invalid"><script>alert(1)</script>')).toBe(
        false
      );

      expect(initGa4('invalid-id')).toBe(false);
      expect(window.gtag).toBeUndefined();

      expect(initGa4('G-TEST123456')).toBe(true);
      expect(typeof window.gtag).toBe('function');
      expect(window.dataLayer).toHaveLength(2);
      expect(Object.prototype.toString.call(window.dataLayer?.[0])).toBe(
        '[object Arguments]'
      );
      expect(toDataLayerTuple(window.dataLayer?.[0])).toEqual([
        'js',
        expect.any(Date),
      ]);
      expect(toDataLayerTuple(window.dataLayer?.[1])).toEqual([
        'config',
        'G-TEST123456',
        {
          send_page_view: false,
          page_location: `${window.location.origin}/mentor-pool?filter_skills=frontend`,
          page_title: '尋找導師 | XChange Talent Pool',
        },
      ]);

      // Subsequent initGa4 with the same measurement ID is idempotent
      expect(initGa4('G-TEST123456')).toBe(true);
      expect(window.dataLayer).toHaveLength(2);

      // Chaining trackPageView pushes a queued ['event', 'page_view', payload] command
      trackPageView('/mentor-pool?token=secret123&filter_skills=frontend');
      expect(toDataLayerTuple(window.dataLayer?.[2])).toEqual([
        'event',
        'page_view',
        {
          page_path: '/mentor-pool?filter_skills=frontend',
          page_location: `${window.location.origin}/mentor-pool?filter_skills=frontend`,
          page_title: '尋找導師 | XChange Talent Pool',
          auth_state: 'loading',
        },
      ]);
    });

    it('validates Clarity project IDs via allowlist and queues pre-script commands in window.clarity.q (#902)', () => {
      clearWindowClarity();

      expect(isValidClarityProjectId('k8v2x9p1q0')).toBe(true);
      expect(isValidClarityProjectId('CLARITY902')).toBe(true);
      expect(isValidClarityProjectId(null)).toBe(false);
      expect(isValidClarityProjectId(undefined)).toBe(false);
      expect(isValidClarityProjectId('')).toBe(false);
      expect(isValidClarityProjectId('abc')).toBe(false);
      expect(isValidClarityProjectId('a'.repeat(33))).toBe(false);
      expect(isValidClarityProjectId('invalid-id')).toBe(false);
      expect(isValidClarityProjectId('../evil')).toBe(false);
      expect(
        isValidClarityProjectId('clarity"><script>alert(1)</script>')
      ).toBe(false);

      expect(initClarity('clarity"><script>alert(1)</script>')).toBe(false);
      expect(window.clarity).toBeUndefined();
      expect(getActiveClarityProjectId()).toBeNull();

      expect(initClarity('k8v2x9p1q0')).toBe(true);
      expect(getActiveClarityProjectId()).toBe('k8v2x9p1q0');
      expect(typeof window.clarity).toBe('function');
      expect(window.clarity?.q).toEqual([]);

      // Mount-time trackEvent before external clarity.ms tag script loads buffers IArguments in window.clarity.q
      trackEvent({ name: 'sign_up_started', feature: 'auth' });

      // No `user_role` tag while the session is still loading (auth_state: 'loading')
      expect(window.clarity?.q).toHaveLength(2);
      expect(Object.prototype.toString.call(window.clarity?.q?.[0])).toBe(
        '[object Arguments]'
      );
      expect((window.clarity?.q ?? []).map(toDataLayerTuple)).toEqual([
        ['event', 'sign_up_started'],
        ['set', 'feature', 'auth'],
      ]);

      // Subsequent initClarity with same ID is idempotent and preserves existing queued commands
      expect(initClarity('k8v2x9p1q0')).toBe(true);
      expect(window.clarity?.q).toHaveLength(2);
    });
  });

  describe('trackPageView', () => {
    it('dispatches GA4 page_view event with sanitized path, location, and title via gtag', () => {
      trackPageView('/mentor-pool', { origin: 'https://xtalent.tw' });

      expect(mockGtag).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/mentor-pool',
        page_location: 'https://xtalent.tw/mentor-pool',
        page_title: 'X-Talent | 站在前輩的肩膀上',
        auth_state: 'loading',
      });
    });

    it('falls back to pushing page_view into window.dataLayer when window.gtag is unavailable', () => {
      delete window.gtag;
      window.dataLayer = [];
      window.history.replaceState({}, '', '/about');

      trackPageView('/about', { title: '關於 X-Talent' });

      expect(window.dataLayer).toEqual([
        {
          event: 'page_view',
          page_path: '/about',
          page_location: `${window.location.origin}/about`,
          page_title: '關於 X-Talent',
          auth_state: 'loading',
        },
      ]);
    });

    it('redacts dynamic user names from page_title on /profile/[id], /profile/[id]/edit, and stale mentor titles', () => {
      document.title = '王小明 - 導師專業背景';
      trackPageView('/profile/7482008160728084', {
        origin: 'https://xtalent.tw',
      });

      expect(mockGtag).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/profile/7482008160728084',
        page_location: 'https://xtalent.tw/profile/7482008160728084',
        page_title: 'User Profile',
        auth_state: 'loading',
      });

      mockGtag.mockClear();
      trackPageView('/profile/7482008160728084/edit?mentor-onboarding=true', {
        origin: 'https://xtalent.tw',
      });

      expect(mockGtag).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/profile/7482008160728084/edit?mentor-onboarding=true',
        page_location:
          'https://xtalent.tw/profile/7482008160728084/edit?mentor-onboarding=true',
        page_title: 'Profile Edit',
        auth_state: 'loading',
      });

      expect(
        resolveSafePageTitle(
          '/mentor-pool',
          '王小明 - 導師專業背景 | XChange Talent Pool'
        )
      ).toBe('User Profile');
    });

    it('preserves static /profile/card title without treating "card" as a user ID', () => {
      expect(resolveSafePageTitle('/profile/card', '完成個人名片')).toBe(
        '完成個人名片'
      );
    });
  });

  describe('trackScrollDepth', () => {
    it('dispatches single unified scroll_depth event with percent_scrolled and skips Clarity', () => {
      trackScrollDepth(100, '/mentor-pool');

      expect(mockGtag).toHaveBeenCalledWith('event', 'scroll_depth', {
        feature: 'engagement',
        percent_scrolled: 100,
        page_path: '/mentor-pool',
        page_location: `${window.location.origin}/`,
        page_title: 'X-Talent | 站在前輩的肩膀上',
        auth_state: 'loading',
      });
      expect(mockClarity).not.toHaveBeenCalled();
    });

    it('ignores out-of-range or non-finite scroll percentages', () => {
      trackScrollDepth(0, '/');
      trackScrollDepth(-25, '/');
      trackScrollDepth(120, '/');
      trackScrollDepth(Number.NaN, '/');

      expect(mockGtag).not.toHaveBeenCalled();
    });
  });

  describe('trackButtonClick & declarative click delegation', () => {
    it('dispatches button_click with sanitized button_id, location, destination, and page_path', () => {
      trackButtonClick({
        buttonId: 'header_signin',
        location: 'header',
        destination: '/auth/signin?token=secret-jwt&callbackUrl=%2Fmentor-pool',
        feature: 'auth',
      });

      expect(mockGtag).toHaveBeenCalledWith('event', 'button_click', {
        feature: 'auth',
        button_id: 'header_signin',
        button_location: 'header',
        link_url: '/auth/signin?callbackUrl=%2Fmentor-pool',
        page_path: '/',
        page_location: `${window.location.origin}/`,
        page_title: 'X-Talent | 站在前輩的肩膀上',
        auth_state: 'loading',
      });
      expect(mockClarity).toHaveBeenCalledWith('event', 'button_click');
      expect(mockClarity).toHaveBeenCalledWith('set', 'feature', 'auth');
      expect(mockClarity).not.toHaveBeenCalledWith(
        'set',
        'user_role',
        expect.anything()
      );
      expect(mockClarity).toHaveBeenCalledWith(
        'set',
        'button_id',
        'header_signin'
      );
    });

    it('extracts click payload from nested child inside [data-analytics-click] link and ignores both inner and outer disabled ancestors', () => {
      const container = document.createElement('div');
      container.innerHTML = `
        <a href="/about?email=leak@example.com&ref=nav" data-analytics-click="header_nav_about" data-analytics-location="header" data-analytics-feature="navigation">
          <span id="inner-label">關於 X-Talent</span>
        </a>
        <button id="disabled-btn" disabled data-analytics-click="disabled_action">Disabled</button>
        <a id="aria-disabled-link" href="/mentor-pool" aria-disabled="true" data-analytics-click="disabled_link">Disabled Link</a>
        <div data-analytics-click="outer_wrapper">
          <button id="nested-disabled-btn" disabled><span id="nested-disabled-span">Inner</span></button>
        </div>
        <fieldset disabled>
          <button id="fieldset-disabled-btn" data-analytics-click="fieldset_action">Fieldset Disabled</button>
        </fieldset>
        <div aria-disabled="true">
          <span id="parent-aria-disabled-item" data-analytics-click="menu_item">Disabled Menu Item</span>
        </div>
      `;

      const innerSpan = container.querySelector('#inner-label');
      expect(getAnalyticsClickPayloadFromElement(innerSpan)).toEqual({
        buttonId: 'header_nav_about',
        location: 'header',
        destination: '/about?ref=nav',
        feature: 'navigation',
      });

      for (const selector of [
        '#disabled-btn',
        '#aria-disabled-link',
        '#nested-disabled-span',
        '#fieldset-disabled-btn',
        '#parent-aria-disabled-item',
      ]) {
        expect(
          getAnalyticsClickPayloadFromElement(container.querySelector(selector))
        ).toBeNull();
      }
    });

    it('supports custom snake_case eventName, safe data-analytics-param-* attributes, and destination omission', () => {
      const container = document.createElement('div');
      container.innerHTML = `
        <a
          id="mentor-card-link"
          href="/profile/7482008160728084"
          data-analytics-click="mentor_card"
          data-analytics-event="mentor_card_click"
          data-analytics-feature="mentor_pool"
          data-analytics-location="mentor_pool_list"
          data-analytics-param-mentor-id="7482008160728084"
          data-analytics-param-name="王小明"
          data-analytics-param-email="leak@example.com"
        >Card</a>
        <a
          id="social-link"
          href="https://www.linkedin.com/in/real-person-slug"
          data-analytics-click="profile_social_link"
          data-analytics-event="profile_social_link_click"
          data-analytics-feature="profile"
          data-analytics-omit-destination="true"
          data-analytics-param-platform="linkedin"
          data-analytics-param-mentor-id="7482008160728084"
        >LinkedIn</a>
      `;

      const mentorCardPayload = getAnalyticsClickPayloadFromElement(
        container.querySelector('#mentor-card-link')
      );
      expect(mentorCardPayload).toEqual({
        buttonId: 'mentor_card',
        eventName: 'mentor_card_click',
        location: 'mentor_pool_list',
        destination: '/profile/7482008160728084',
        feature: 'mentor_pool',
        metadata: {
          mentor_id: '7482008160728084',
        },
      });

      trackButtonClick(mentorCardPayload!);
      expect(mockGtag).toHaveBeenCalledWith('event', 'mentor_card_click', {
        feature: 'mentor_pool',
        mentor_id: '7482008160728084',
        button_id: 'mentor_card',
        button_location: 'mentor_pool_list',
        link_url: '/profile/7482008160728084',
        page_path: '/',
        page_location: `${window.location.origin}/`,
        page_title: 'X-Talent | 站在前輩的肩膀上',
        auth_state: 'loading',
      });

      const socialPayload = getAnalyticsClickPayloadFromElement(
        container.querySelector('#social-link')
      );
      expect(socialPayload).toEqual({
        buttonId: 'profile_social_link',
        eventName: 'profile_social_link_click',
        feature: 'profile',
        metadata: {
          platform: 'linkedin',
          mentor_id: '7482008160728084',
        },
      });
      expect(socialPayload?.destination).toBeUndefined();
    });

    it('omits unsafe or contact URI schemes (javascript:, data:, vbscript:, mailto:, tel:) from link destinations', () => {
      const container = document.createElement('div');
      container.innerHTML = `
        <a id="mailto-link" href="mailto:mentor@example.com" data-analytics-click="contact_email">Email</a>
        <a id="tel-link" href="tel:+886912345678" data-analytics-click="contact_phone">Phone</a>
        <a id="js-link" href="JavaScript:void(0)" data-analytics-click="noop_js">JS</a>
        <a id="data-link" href="data:text/html,<script>alert(1)</script>" data-analytics-click="noop_data">Data</a>
        <a id="vbs-link" href="vbscript:msgbox(1)" data-analytics-click="noop_vbs">VBS</a>
      `;

      for (const selector of [
        '#mailto-link',
        '#tel-link',
        '#js-link',
        '#data-link',
        '#vbs-link',
      ]) {
        const payload = getAnalyticsClickPayloadFromElement(
          container.querySelector(selector)
        );
        expect(payload?.destination).toBeUndefined();
      }

      expect(isAllowedAnalyticsUrl('mailto:user@example.com')).toBe(false);
      expect(isAllowedAnalyticsUrl('tel:+886912345678')).toBe(false);
      expect(isAllowedAnalyticsUrl('JavaScript:alert(1)')).toBe(false);
      expect(isAllowedAnalyticsUrl('data:text/plain,hello')).toBe(false);
      expect(isAllowedAnalyticsUrl('vbscript:msgbox(1)')).toBe(false);
      expect(isAllowedAnalyticsUrl('//evil.example.com/path')).toBe(false);
      expect(
        isAllowedAnalyticsUrl(`/${String.fromCharCode(92)}evil.example.com`)
      ).toBe(false);
      expect(isAllowedAnalyticsUrl('/mentor-pool')).toBe(true);
      expect(isAllowedAnalyticsUrl('http://localhost:3000/about')).toBe(true);
      expect(
        isAllowedAnalyticsUrl('https://xtalent.xchange.com.tw/about')
      ).toBe(true);
    });
  });

  describe('trackEvent & setAnalyticsTag', () => {
    it('sends standard events to GA4 with sanitized page context and sets scrubbed session tags in Clarity', () => {
      expect(ANALYTICS_FEATURES).toContain('mentor_pool');

      trackEvent({
        name: 'login',
        feature: 'auth',
        metadata: {
          method: 'Google',
          user_role: 'mentee',
          email: 'leak@example.com',
        },
      });

      // Metadata can never set identity params: user_role is composed centrally
      // and omitted while the session is still loading.
      expect(mockGtag).toHaveBeenCalledWith('event', 'login', {
        feature: 'auth',
        method: 'Google',
        auth_state: 'loading',
        page_location: `${window.location.origin}/`,
        page_title: 'X-Talent | 站在前輩的肩膀上',
      });
      expect(mockClarity).toHaveBeenCalledWith('event', 'login');
      expect(mockClarity).toHaveBeenCalledWith('set', 'feature', 'auth');
      expect(mockClarity).toHaveBeenCalledWith('set', 'method', 'Google');
      expect(mockClarity).not.toHaveBeenCalledWith(
        'set',
        'user_role',
        expect.anything()
      );
      expect(mockClarity).not.toHaveBeenCalledWith(
        'set',
        'email',
        expect.anything()
      );
    });

    it('binds internal user_id & user_role via gtag config on login, attaches them to events, and clears with null on logout (#866)', () => {
      delete window.gtag;
      window.dataLayer = [];
      expect(initGa4('G-TEST123456')).toBe(true);

      // Login as mentor -> dispatches gtag('config', gaId, { send_page_view: false, user_id, user_role })
      setAnalyticsUserContext({ userId: '999998', userRole: 'mentor' });
      expect(getAnalyticsUserContext()).toEqual({
        userId: '999998',
        userRole: 'mentor',
      });
      expect(toDataLayerTuple(window.dataLayer?.[2])).toEqual([
        'config',
        'G-TEST123456',
        {
          send_page_view: false,
          user_id: '999998',
          user_role: 'mentor',
        },
      ]);

      // Subsequent events automatically carry user_id, user_role & auth_state
      trackPageView('/mentor-pool', { title: '尋找導師' });
      expect(toDataLayerTuple(window.dataLayer?.[3])).toEqual([
        'event',
        'page_view',
        {
          page_path: '/mentor-pool',
          page_location: `${window.location.origin}/mentor-pool`,
          page_title: '尋找導師',
          user_id: '999998',
          auth_state: 'authenticated',
          user_role: 'mentor',
        },
      ]);

      // Logout -> clears GA4 user_id with null and resets user_role to guest
      clearAnalyticsUser();
      expect(getAnalyticsUserContext()).toEqual({
        userId: null,
        userRole: 'guest',
      });
      expect(toDataLayerTuple(window.dataLayer?.[4])).toEqual([
        'config',
        'G-TEST123456',
        {
          send_page_view: false,
          user_id: null,
          user_role: 'guest',
        },
      ]);

      // Post-logout events omit user_id and attach auth_state/user_role: 'guest'
      trackPageView('/', { title: 'X-Talent 首頁' });
      expect(toDataLayerTuple(window.dataLayer?.[5])).toEqual([
        'event',
        'page_view',
        {
          page_path: '/',
          page_location: `${window.location.origin}/`,
          page_title: 'X-Talent 首頁',
          auth_state: 'guest',
          user_role: 'guest',
        },
      ]);
    });

    it('falls back to pushing config/set commands into window.dataLayer when window.gtag is unavailable and rejects PII user_id values (#866)', () => {
      delete window.gtag;
      window.dataLayer = [];

      expect(sanitizeAnalyticsUserId(7482008160728084)).toBe(
        '7482008160728084'
      );
      expect(sanitizeAnalyticsUserId('user-1')).toBe('user-1');
      expect(sanitizeAnalyticsUserId(null)).toBeNull();
      expect(sanitizeAnalyticsUserId(undefined)).toBeNull();
      expect(sanitizeAnalyticsUserId(-1)).toBeNull();
      expect(sanitizeAnalyticsUserId(0)).toBeNull();
      expect(sanitizeAnalyticsUserId(1.5)).toBeNull();
      expect(sanitizeAnalyticsUserId(Number.MAX_SAFE_INTEGER + 1)).toBeNull();
      expect(sanitizeAnalyticsUserId('0')).toBeNull();
      expect(sanitizeAnalyticsUserId('undefined')).toBeNull();
      expect(sanitizeAnalyticsUserId('null')).toBeNull();
      expect(sanitizeAnalyticsUserId('---')).toBeNull();
      expect(sanitizeAnalyticsUserId('a'.repeat(65))).toBeNull();
      expect(sanitizeAnalyticsUserId('private@example.com')).toBeNull();
      expect(sanitizeAnalyticsUserId('user%40example.com')).toBeNull();
      expect(sanitizeAnalyticsUserId('Alice Chen')).toBeNull();
      expect(sanitizeAnalyticsUserId('王小明')).toBeNull();
      expect(
        sanitizeAnalyticsUserId('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig')
      ).toBeNull();
      expect(sanitizeAnalyticsUserId('mock-access-token')).toBeNull();

      expect(resolveAnalyticsUserRole(null)).toBe('guest');
      expect(resolveAnalyticsUserRole(undefined)).toBe('guest');
      expect(
        resolveAnalyticsUserRole({ id: 'leak@example.com', isMentor: true })
      ).toBe('guest');
      expect(resolveAnalyticsUserRole({ id: '123', isMentor: false })).toBe(
        'mentee'
      );
      expect(resolveAnalyticsUserRole({ user_id: 456, is_mentor: true })).toBe(
        'mentor'
      );

      setAnalyticsUserContext(
        { userId: '888', userRole: 'mentee' },
        { gaId: 'G-FALLBACK866' }
      );
      clearAnalyticsUser({ gaId: 'G-FALLBACK866' });
      setAnalyticsUserContext({ userId: '889', userRole: 'mentor' });

      expect(window.dataLayer).toHaveLength(3);
      expect(Object.prototype.toString.call(window.dataLayer?.[0])).toBe(
        '[object Arguments]'
      );
      expect(Object.prototype.toString.call(window.dataLayer?.[1])).toBe(
        '[object Arguments]'
      );
      expect(Object.prototype.toString.call(window.dataLayer?.[2])).toBe(
        '[object Arguments]'
      );
      expect(toDataLayerTuple(window.dataLayer?.[0])).toEqual([
        'config',
        'G-FALLBACK866',
        { send_page_view: false, user_id: '888', user_role: 'mentee' },
      ]);
      expect(toDataLayerTuple(window.dataLayer?.[1])).toEqual([
        'config',
        'G-FALLBACK866',
        { send_page_view: false, user_id: null, user_role: 'guest' },
      ]);
      expect(toDataLayerTuple(window.dataLayer?.[2])).toEqual([
        'set',
        { user_id: '889', user_role: 'mentor' },
      ]);

      expect(
        sanitizeAnalyticsMetadata({
          user_id: 'leak@example.com',
          user_role: 'invalid_role',
          method: 'Email',
        })
      ).toEqual({
        method: 'Email',
      });

      // Reusing the same window.gtag function after resetAnalyticsUserState re-emits config
      window.gtag = mockGtag;
      setAnalyticsUserContext(
        { userId: null, userRole: 'guest' },
        { gaId: 'G-FALLBACK866' }
      );
      expect(mockGtag).toHaveBeenCalledTimes(1);

      mockGtag.mockClear();
      resetAnalyticsUserState();
      setAnalyticsUserContext(
        { userId: null, userRole: 'guest' },
        { gaId: 'G-FALLBACK866' }
      );
      expect(mockGtag).toHaveBeenCalledTimes(1);
    });

    it('validates VALID_EVENT_NAME_PATTERN and attaches auth_state: loading before the session resolves in trackEvent (#902)', () => {
      for (const invalidName of [
        '',
        '   ',
        'a',
        'Login',
        '123_event',
        '_leading_underscore',
        'event-with-hyphen',
        'event with space',
        'leak@example.com',
        'a'.repeat(50),
      ]) {
        trackEvent({ name: invalidName, feature: 'auth' });
      }

      expect(mockGtag).not.toHaveBeenCalled();
      expect(mockClarity).not.toHaveBeenCalled();

      trackEvent({ name: 'sign_up_started', feature: 'auth' });

      expect(mockGtag).toHaveBeenCalledWith('event', 'sign_up_started', {
        feature: 'auth',
        auth_state: 'loading',
        page_location: `${window.location.origin}/`,
        page_title: 'X-Talent | 站在前輩的肩膀上',
      });
      expect(mockClarity).toHaveBeenCalledWith('event', 'sign_up_started');
      expect(mockClarity).toHaveBeenCalledWith('set', 'feature', 'auth');
      expect(mockClarity).not.toHaveBeenCalledWith(
        'set',
        'user_role',
        expect.anything()
      );
    });

    it('overrides page_location and page_title on non-page_view events so gtag never reads raw URL secrets or profile names', () => {
      window.history.replaceState(
        {},
        '',
        '/profile/7482008160728084?token=secret123&q=%E7%8E%8B%E5%B0%8F%E6%98%8E'
      );
      document.title = '王小明 - 導師專業背景 | XChange Talent Pool';

      trackEvent({
        name: 'profile_tab_click',
        feature: 'profile',
        metadata: { tab_name: 'feedback', mentor_id: '7482008160728084' },
      });

      expect(mockGtag).toHaveBeenCalledWith('event', 'profile_tab_click', {
        feature: 'profile',
        tab_name: 'feedback',
        mentor_id: '7482008160728084',
        page_location: `${window.location.origin}/profile/7482008160728084`,
        page_title: 'User Profile',
        auth_state: 'loading',
      });
    });

    it('bypasses Microsoft Clarity when skipClarity is true', () => {
      trackEvent(
        {
          name: 'performance_lcp_measured',
          feature: 'performance',
          metadata: { raw_value: 2500, rating: 'good' },
        },
        { skipClarity: true }
      );

      expect(mockGtag).toHaveBeenCalledWith(
        'event',
        'performance_lcp_measured',
        {
          feature: 'performance',
          raw_value: 2500,
          rating: 'good',
          page_location: `${window.location.origin}/`,
          page_title: 'X-Talent | 站在前輩的肩膀上',
          auth_state: 'loading',
        }
      );
      expect(mockClarity).not.toHaveBeenCalled();
    });

    it('sets non-PII analytics tags in Clarity and blocks PII tags', () => {
      setAnalyticsTag('onboarding_step', '3');
      setAnalyticsTag('email', 'user@example.com');
      setAnalyticsTag('user_hint', 'contact user@example.com');

      expect(mockClarity).toHaveBeenCalledTimes(1);
      expect(mockClarity).toHaveBeenCalledWith('set', 'onboarding_step', '3');
    });

    it('no-ops safely during SSR when window is undefined', () => {
      vi.stubGlobal('window', undefined);
      try {
        expect(() => {
          expect(initGa4('G-TEST123456')).toBe(false);
          expect(initClarity('k8v2x9p1q0')).toBe(false);
          trackPageView('/');
          trackScrollDepth(50, '/');
          trackButtonClick({ buttonId: 'cta_hero' });
          trackEvent({ name: 'sign_up_started', feature: 'auth' });
          setAnalyticsTag('role', 'mentee');
        }).not.toThrow();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('PII redaction guardrails', () => {
    it('strips email, name, token, password, free-text query, and sensitive values from metadata', () => {
      const sanitized = sanitizeAnalyticsMetadata({
        step: 2,
        is_mentor: true,
        cta: 'hero',
        filter_type: 'filter_skills',
        filter_value: 'frontend',
        email: 'mentee@example.com',
        user_email: 'mentor@example.com',
        name: '陳大文',
        full_name: 'Chen Da Wen',
        q: '王小明',
        search_pattern: '陳大文',
        access_token: 'secret-access-token',
        idToken: 'secret-id-token',
        password: 'hunter2',
        leaked_email_in_note: 'reach me at leak@example.com',
        leaked_mailto: 'mailto:leak@example.com',
        leaked_tel: 'tel:+886912345678',
        leaked_data_uri: 'data:text/html,<script>alert(1)</script>',
        leaked_vbscript: 'vbscript:msgbox(1)',
        leaked_jwt:
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
        leaked_bearer: 'Bearer sk_live_1234567890abcdef',
      });

      expect(sanitized).toEqual({
        step: 2,
        is_mentor: true,
        cta: 'hero',
        filter_type: 'filter_skills',
        filter_value: 'frontend',
      });
    });

    it('recursively scrubs nested callbackUrl params, strips free-text search queries, and redacts PII path segments', () => {
      expect(
        sanitizeUrlForAnalytics(
          'https://xtalent.tw/auth/email-verify?token=abc123&email=user@example.com&source=banner#id_token=xyz'
        )
      ).toBe('https://xtalent.tw/auth/email-verify?source=banner');

      expect(
        sanitizeUrlForAnalytics(
          '/auth/google/callback/redirect?code=4%2F0AX4XfWh&state=csrf123'
        )
      ).toBe('/auth/google/callback/redirect');

      // Nested callbackUrl carrying token & email must have inner query secrets stripped
      expect(
        sanitizeUrlForAnalytics(
          '/auth/signin?callbackUrl=%2Fauth%2Femail-verify%3Ftoken%3Dsecret123%26email%3Dleak%40example.com%26source%3Dbanner'
        )
      ).toBe(
        '/auth/signin?callbackUrl=%2Fauth%2Femail-verify%3Fsource%3Dbanner'
      );

      // Double-encoded nested callbackUrl is also decoded and scrubbed
      expect(
        sanitizeUrlForAnalytics(
          '/auth/signin?callbackUrl=%252Fauth%252Femail-verify%253Ftoken%253Dsecret123%2526source%253Dbanner'
        )
      ).toBe(
        '/auth/signin?callbackUrl=%2Fauth%2Femail-verify%3Fsource%3Dbanner'
      );

      // Overly deep nested callbackUrl (> 3 levels) fails closed and drops the deepest callbackUrl
      const level4 = encodeURIComponent('/final?token=deepSecret&ok=1');
      const level3 = encodeURIComponent(`/step3?callbackUrl=${level4}`);
      const level2 = encodeURIComponent(`/step2?callbackUrl=${level3}`);
      const level1 = encodeURIComponent(`/step1?callbackUrl=${level2}`);
      const deepSanitized = sanitizeUrlForAnalytics(
        `/auth/signin?callbackUrl=${level1}`
      );
      expect(deepSanitized).not.toContain('deepSecret');

      // Free-text search query ?q= stripped while structured catalog filter codes stay intact
      expect(
        sanitizeUrlForAnalytics(
          '/mentor-pool?q=%E7%8E%8B%E5%B0%8F%E6%98%8E&filter_skills=frontend&filter_industries=tech'
        )
      ).toBe('/mentor-pool?filter_skills=frontend&filter_industries=tech');

      // Path segment containing email or JWT is redacted to root path
      expect(
        sanitizeUrlForAnalytics('/invite/private@example.com/accept')
      ).toBe('/');
      expect(
        sanitizeUrlForAnalytics('https://xtalent.tw/invite/user%40example.com')
      ).toBe('https://xtalent.tw/');

      // Non-HTTP URI schemes return safe fallback '/'
      expect(sanitizeUrlForAnalytics('mailto:user@example.com')).toBe('/');
      expect(sanitizeUrlForAnalytics('tel:+886912345678')).toBe('/');
      expect(sanitizeUrlForAnalytics('javascript:alert(1)')).toBe('/');
      expect(
        sanitizeUrlForAnalytics('data:text/html,<script>alert(1)</script>')
      ).toBe('/');
      expect(sanitizeUrlForAnalytics('vbscript:msgbox(1)')).toBe('/');
    });
  });

  describe('trackFormValidationFailed & upgradeClaritySession (#950)', () => {
    it('normalizes allowlisted field keys, maps prototype/PII strings to other, attaches clarity_playback_url, and upgrades Clarity session', () => {
      const gtagCalls: unknown[][] = [];
      const clarityCalls: unknown[][] = [];
      window.gtag = vi.fn((...args: unknown[]) => {
        gtagCalls.push(args);
      }) as unknown as Window['gtag'];
      const clarityFn = vi.fn((...args: unknown[]) => {
        clarityCalls.push(args);
        if (args[0] === 'metadata' && typeof args[1] === 'function') {
          (args[1] as (p: unknown) => void)({
            projectId: 'vwimm8rumd',
            userId: 'clarityUser1',
            sessionId: 'claritySess1',
          });
        }
      });
      Object.assign(clarityFn, { q: [] });
      window.clarity = clarityFn as unknown as Window['clarity'];

      initGa4('G-TEST950ABC');
      initClarity('vwimm8rumd');
      registerClarityMetadataListener();
      gtagCalls.length = 0;
      clarityCalls.length = 0;

      trackFormValidationFailed({
        feature: 'profile',
        formId: 'mentor_onboarding',
        invalidKeys: [
          'name',
          'avatarFile',
          'work_experiences.0.company',
          'constructor',
          'toString',
          '__proto__',
          '王小明@example.com',
        ],
      });

      const eventCall = gtagCalls.find(
        (c) => c[0] === 'event' && c[1] === 'form_validation_failed'
      );
      expect(eventCall).toBeDefined();
      expect(eventCall?.[2]).toMatchObject({
        feature: 'profile',
        form_id: 'mentor_onboarding',
        primary_field: 'profile_name',
        invalid_count: 4,
        clarity_playback_url:
          'https://clarity.microsoft.com/player/vwimm8rumd/clarityUser1/claritySess1',
      });

      const serialized = JSON.stringify(gtagCalls);
      expect(serialized).not.toContain('王小明');
      expect(serialized).not.toContain('example.com');
      expect(serialized).not.toContain('constructor');
      expect(clarityCalls).toContainEqual([
        'upgrade',
        'form_validation_failed',
      ]);

      // Empty invalidKeys is a safe no-op
      gtagCalls.length = 0;
      trackFormValidationFailed({
        feature: 'onboarding',
        formId: 'mentee_onboarding',
        invalidKeys: [],
        step: 1,
      });
      expect(gtagCalls).toHaveLength(0);

      // upgradeClaritySession rejects PII / unsafe filenames and accepts safe tokens
      clarityCalls.length = 0;
      upgradeClaritySession('王小明_履歷照.jpg');
      upgradeClaritySession('user@example.com');
      upgradeClaritySession('avatar_upload_failed');
      expect(clarityCalls).toEqual([['upgrade', 'avatar_upload_failed']]);
    });
  });

  describe('identity params: user_id, auth_state, user_role, last_login_user_id (composed centrally)', () => {
    const COOKIE = 'xt_luid';

    afterEach(() => {
      document.cookie = `${COOKIE}=; Path=/; Max-Age=0`;
    });

    it('attaches last_login_user_id from the cookie to every event, including guest and loading events', () => {
      document.cookie = `${COOKIE}=v1.999998.1800000000.1800000000; Path=/`;

      trackEvent({ name: 'sign_up_started', feature: 'auth' });
      expect(mockGtag).toHaveBeenLastCalledWith(
        'event',
        'sign_up_started',
        expect.objectContaining({
          auth_state: 'loading',
          last_login_user_id: '999998',
        })
      );

      clearAnalyticsUser();
      trackPageView('/mentor-pool', { title: '尋找導師' });
      const [, , payload] = mockGtag.mock.calls.at(-1) as [
        string,
        string,
        Record<string, unknown>,
      ];
      expect(payload).toMatchObject({
        auth_state: 'guest',
        user_role: 'guest',
        last_login_user_id: '999998',
      });
      expect(payload).not.toHaveProperty('user_id');
    });

    it('omits last_login_user_id when the cookie is missing or malformed', () => {
      trackEvent({ name: 'sign_up_started', feature: 'auth' });
      expect(mockGtag.mock.calls.at(-1)?.[2]).not.toHaveProperty(
        'last_login_user_id'
      );

      document.cookie = `${COOKIE}=v1.leak@example.com.1.1; Path=/`;
      trackEvent({ name: 'sign_up_started', feature: 'auth' });
      expect(mockGtag.mock.calls.at(-1)?.[2]).not.toHaveProperty(
        'last_login_user_id'
      );
    });

    it.each(['eyJhbGciOiJIUzI1NiJ9', 'guest', 'null', 'undefined'])(
      'omits a tampered cookie id %j that passes the cookie format but fails the analytics user-id rule',
      (tamperedId) => {
        document.cookie = `${COOKIE}=v1.${tamperedId}.1800000000.1800000000; Path=/`;
        trackEvent({ name: 'sign_up_started', feature: 'auth' });
        expect(mockGtag.mock.calls.at(-1)?.[2]).not.toHaveProperty(
          'last_login_user_id'
        );
      }
    );

    it('attaches the authenticated user_id centrally and ignores identity keys in metadata', () => {
      document.cookie = `${COOKIE}=v1.999998.1800000000.1800000000; Path=/`;
      setAnalyticsUserContext({ userId: '777', userRole: 'mentee' });

      trackEvent({
        name: 'mentor_card_click',
        feature: 'mentor_pool',
        metadata: {
          user_id: '123',
          USER_ROLE: 'mentor',
          auth_state: 'guest',
          last_login_user_id: '555',
        },
      });

      const [, , payload] = mockGtag.mock.calls.at(-1) as [
        string,
        string,
        Record<string, unknown>,
      ];
      expect(payload).not.toHaveProperty('USER_ROLE');
      expect(payload).toMatchObject({
        user_id: '777',
        auth_state: 'authenticated',
        user_role: 'mentee',
        last_login_user_id: '999998',
      });
      expect(sanitizeAnalyticsMetadata({ user_id: '123' })).toEqual({});
    });

    it('keeps the authenticated state across a same-account re-sync (useSession().update())', () => {
      setAnalyticsUserContext({ userId: '777', userRole: 'mentee' });
      setAnalyticsUserContext({ userId: '777', userRole: 'mentor' });

      trackEvent({ name: 'profile_update_submitted', feature: 'profile' });
      expect(mockGtag).toHaveBeenLastCalledWith(
        'event',
        'profile_update_submitted',
        expect.objectContaining({
          auth_state: 'authenticated',
          user_role: 'mentor',
        })
      );
    });
  });
});
