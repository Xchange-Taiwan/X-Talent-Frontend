import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  initGa4,
  resetAnalyticsUserState,
  sanitizeUrlForAnalytics,
  setAnalyticsUserContext,
  syncGaPageContext,
  trackEvent,
  trackPageView,
} from './analytics';

// X-Tracker #1047: mentor-pool filter values typed into the URL must never
// reach GA through page_location / page_path / page_referrer / link_url.

const SYNTHETIC_NAME = '測試姓名甲';
const SYNTHETIC_PHONE = '0900000000';
const GA_ID = 'G-TEST123456';

function toTuple(entry: unknown): unknown[] {
  return Array.from(entry as ArrayLike<unknown>);
}

function setReferrer(value: string): void {
  Object.defineProperty(document, 'referrer', {
    value,
    configurable: true,
  });
}

function gtagCalls(mock: ReturnType<typeof vi.fn>, command: string) {
  return mock.mock.calls.filter((call) => call[0] === command);
}

function lastSetParams(mock: ReturnType<typeof vi.fn>) {
  const sets = gtagCalls(mock, 'set');
  return sets[sets.length - 1]?.[1] as Record<string, unknown> | undefined;
}

function expectNoSyntheticValues(value: unknown): void {
  const text = JSON.stringify(value);
  const decoded = decodeURIComponent(text);
  for (const haystack of [text, decoded]) {
    expect(haystack).not.toContain(SYNTHETIC_NAME);
    expect(haystack).not.toContain(SYNTHETIC_PHONE);
  }
}

const filterQuery = `filter_skills=${encodeURIComponent(
  `${SYNTHETIC_NAME},${SYNTHETIC_PHONE}`
)}&filter_topics=${SYNTHETIC_PHONE}`;

describe('sanitizeUrlForAnalytics drops filter_* keys (X-Tracker #1047)', () => {
  it('drops every filter_ / filter- key, case-insensitively, including repeats', () => {
    expect(
      sanitizeUrlForAnalytics(
        `/mentor-pool?${filterQuery}&FILTER_Industries=x&filter-new=y&filter_skills=z&sort_by=recent`
      )
    ).toBe('/mentor-pool?sort_by=recent');
  });

  it('drops a percent-encoded filter key', () => {
    expect(
      sanitizeUrlForAnalytics(`/mentor-pool?filter%5Fskills=${SYNTHETIC_PHONE}`)
    ).toBe('/mentor-pool');
  });

  it('drops filter keys inside a nested callback URL', () => {
    const nested = encodeURIComponent(`/mentor-pool?${filterQuery}`);
    const result = sanitizeUrlForAnalytics(
      `/auth/signin?callbackUrl=${nested}`
    );
    expectNoSyntheticValues(result);
    expect(result).not.toContain('filter_');
  });

  it('keeps attribution and other non-filter keys on absolute URLs', () => {
    expect(
      sanitizeUrlForAnalytics(
        `https://talent.example/mentor-pool?utm_source=line&gclid=abc&${filterQuery}`
      )
    ).toBe('https://talent.example/mentor-pool?utm_source=line&gclid=abc');
  });

  it('does not treat keys that merely contain "filter" as filter keys', () => {
    expect(sanitizeUrlForAnalytics('/x?prefilter=1&filters=2')).toBe(
      '/x?prefilter=1&filters=2'
    );
  });
});

describe('GA page context: gtag set owns page_location / page_referrer (X-Tracker #1047)', () => {
  let mockGtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;

  beforeEach(() => {
    resetAnalyticsUserState();
    mockGtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = mockGtag;
    window.dataLayer = [];
    window.history.replaceState({}, '', '/');
    setReferrer('');
    document.title = '尋找導師';
  });

  afterEach(() => {
    resetAnalyticsUserState();
    delete window.gtag;
    delete window.dataLayer;
    window.history.replaceState({}, '', '/');
    setReferrer('');
  });

  it('T1: initGa4 queues js, then a safe set, then config without page fields', () => {
    delete window.gtag;
    delete window.dataLayer;
    window.history.replaceState({}, '', `/mentor-pool?${filterQuery}&q=secret`);
    setReferrer(`${window.location.origin}/?${filterQuery}`);

    expect(initGa4(GA_ID)).toBe(true);

    const tuples = (window.dataLayer ?? []).map(toTuple);
    expect(tuples.map((t) => t[0])).toEqual(['js', 'set', 'config']);
    expect(tuples[1]).toEqual([
      'set',
      {
        page_location: `${window.location.origin}/mentor-pool`,
        page_referrer: `${window.location.origin}/`,
      },
    ]);
    expect(tuples[2]).toEqual(['config', GA_ID, { send_page_view: false }]);
    expectNoSyntheticValues(tuples);
  });

  it('T1: re-running initGa4 does not push another set or advance the referrer', () => {
    window.history.replaceState({}, '', '/mentor-pool');
    initGa4(GA_ID);
    const before = gtagCalls(mockGtag, 'set').length;
    initGa4(GA_ID);
    expect(gtagCalls(mockGtag, 'set').length).toBe(before);
  });

  it('T7: an empty referrer is set explicitly to an empty string', () => {
    window.history.replaceState({}, '', '/mentor-pool');
    initGa4(GA_ID);
    expect(lastSetParams(mockGtag)).toEqual({
      page_location: `${window.location.origin}/mentor-pool`,
      page_referrer: '',
    });
  });

  it('T7: a non-http referrer becomes an empty string, not "/"', () => {
    setReferrer('android-app://com.example.app/');
    initGa4(GA_ID);
    expect(lastSetParams(mockGtag)?.page_referrer).toBe('');
  });

  it('keeps a safe external referrer for traffic-source attribution', () => {
    setReferrer('https://www.google.com/');
    initGa4(GA_ID);
    expect(lastSetParams(mockGtag)?.page_referrer).toBe(
      'https://www.google.com/'
    );
  });

  it('T2: login and logout config never carry page fields and do not reset the set context', () => {
    window.history.replaceState({}, '', `/mentor-pool?${filterQuery}`);
    initGa4(GA_ID);
    const setsBefore = gtagCalls(mockGtag, 'set').length;

    setAnalyticsUserContext(
      { userId: '123', userRole: 'mentor' },
      { gaId: GA_ID }
    );
    setAnalyticsUserContext(
      { userId: null, userRole: 'guest' },
      { gaId: GA_ID }
    );

    for (const call of gtagCalls(mockGtag, 'config')) {
      const params = call[2] as Record<string, unknown>;
      expect(params).not.toHaveProperty('page_location');
      expect(params).not.toHaveProperty('page_referrer');
    }
    expect(gtagCalls(mockGtag, 'set').length).toBe(setsBefore);
    expectNoSyntheticValues(mockGtag.mock.calls);
  });

  it('T3: a pathname change makes the previous safe location the referrer', () => {
    setReferrer('https://www.google.com/');
    window.history.replaceState(
      {},
      '',
      `/mentor-pool?${filterQuery}&sort_by=recent`
    );
    initGa4(GA_ID);

    window.history.pushState({}, '', '/profile/123');
    syncGaPageContext();

    expect(lastSetParams(mockGtag)).toEqual({
      page_location: `${window.location.origin}/profile/123`,
      page_referrer: `${window.location.origin}/mentor-pool?sort_by=recent`,
    });

    window.history.pushState({}, '', '/');
    syncGaPageContext();
    expect(lastSetParams(mockGtag)).toEqual({
      page_location: `${window.location.origin}/`,
      page_referrer: `${window.location.origin}/profile/123`,
    });
    expectNoSyntheticValues(mockGtag.mock.calls);
  });

  it('T5: a query-only change updates the location but keeps the referrer and sends no page_view', () => {
    setReferrer('https://www.google.com/');
    window.history.replaceState({}, '', '/mentor-pool?sort_by=recent');
    initGa4(GA_ID);

    window.history.pushState(
      {},
      '',
      `/mentor-pool?sort_by=popularity&${filterQuery}`
    );
    syncGaPageContext();

    expect(lastSetParams(mockGtag)).toEqual({
      page_location: `${window.location.origin}/mentor-pool?sort_by=popularity`,
      page_referrer: 'https://www.google.com/',
    });
    expect(gtagCalls(mockGtag, 'event')).toHaveLength(0);
  });

  it('T5: syncing the same URL twice does not push a duplicate set', () => {
    window.history.replaceState({}, '', '/mentor-pool');
    initGa4(GA_ID);
    const before = gtagCalls(mockGtag, 'set').length;
    syncGaPageContext();
    syncGaPageContext();
    expect(gtagCalls(mockGtag, 'set').length).toBe(before);
  });

  it('T4: sync works before any session or page_view (no initGa4 needed for state)', () => {
    window.history.replaceState({}, '', `/mentor-pool?${filterQuery}`);
    syncGaPageContext();
    trackEvent({ name: 'button_click', feature: 'mentor_pool' });
    const [event] = gtagCalls(mockGtag, 'event');
    expect((event?.[2] as Record<string, unknown>).page_location).toBe(
      `${window.location.origin}/mentor-pool`
    );
  });

  it('app events re-sync on dispatch so a navigation without an explicit sync is still covered', () => {
    window.history.replaceState({}, '', '/mentor-pool');
    initGa4(GA_ID);

    window.history.pushState({}, '', `/profile/123?${filterQuery}`);
    trackEvent({ name: 'button_click', feature: 'mentor_pool' });

    const sets = gtagCalls(mockGtag, 'set');
    const events = gtagCalls(mockGtag, 'event');
    expect(lastSetParams(mockGtag)).toEqual({
      page_location: `${window.location.origin}/profile/123`,
      page_referrer: `${window.location.origin}/mentor-pool`,
    });
    // The set must be queued before the event that relies on it.
    const setIndex = mockGtag.mock.calls.indexOf(sets[sets.length - 1]!);
    const eventIndex = mockGtag.mock.calls.indexOf(events[0]!);
    expect(setIndex).toBeLessThan(eventIndex);
  });

  it('trackPageView with the coordinator path (pathname + search) carries no filter values', () => {
    window.history.replaceState({}, '', `/mentor-pool?${filterQuery}`);
    initGa4(GA_ID);
    trackPageView(`/mentor-pool?${filterQuery}`);
    const [event] = gtagCalls(mockGtag, 'event');
    expect(event?.[2]).toMatchObject({
      page_path: '/mentor-pool',
      page_location: `${window.location.origin}/mentor-pool`,
    });
    expectNoSyntheticValues(mockGtag.mock.calls);
  });

  it('T8: the final GA exit re-sanitizes URL fields passed through metadata', () => {
    trackEvent({
      name: 'button_click',
      feature: 'mentor_pool',
      metadata: {
        page_location: `https://talent.example/mentor-pool?${filterQuery}`,
        page_path: `/mentor-pool?${filterQuery}`,
        page_referrer: `https://talent.example/?${filterQuery}`,
        link_url: `https://talent.example/mentor-pool?${filterQuery}`,
      },
    });
    const [event] = gtagCalls(mockGtag, 'event');
    expect(event?.[2]).toMatchObject({
      page_location: 'https://talent.example/mentor-pool',
      page_path: '/mentor-pool',
      page_referrer: 'https://talent.example/',
      link_url: 'https://talent.example/mentor-pool',
    });
    expectNoSyntheticValues(event);
  });

  it('T8: a non-http page_referrer passed through metadata becomes an empty string', () => {
    trackEvent({
      name: 'button_click',
      feature: 'mentor_pool',
      metadata: { page_referrer: 'android-app://com.example.app/' },
    });
    const [event] = gtagCalls(mockGtag, 'event');
    expect((event?.[2] as Record<string, unknown>).page_referrer).toBe('');
  });

  it('T9: the dataLayer fallback gets the same sanitized payload', () => {
    delete window.gtag;
    window.dataLayer = [];
    window.history.replaceState({}, '', `/mentor-pool?${filterQuery}`);
    trackEvent({
      name: 'button_click',
      feature: 'mentor_pool',
      metadata: { link_url: `/mentor-pool?${filterQuery}` },
    });
    expectNoSyntheticValues(window.dataLayer);
    const pushed = window.dataLayer?.find(
      (entry) => (entry as { event?: string }).event === 'button_click'
    ) as Record<string, unknown> | undefined;
    expect(pushed).toMatchObject({
      page_location: `${window.location.origin}/mentor-pool`,
      link_url: '/mentor-pool',
    });
  });

  it('resetAnalyticsUserState clears the page context so the next sync starts fresh', () => {
    window.history.replaceState({}, '', '/mentor-pool');
    initGa4(GA_ID);
    resetAnalyticsUserState();
    mockGtag.mockClear();
    setReferrer('https://www.google.com/');
    window.history.pushState({}, '', '/profile/123');
    initGa4(GA_ID);
    expect(lastSetParams(mockGtag)?.page_referrer).toBe(
      'https://www.google.com/'
    );
  });
});
