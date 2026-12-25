import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { replaceHrefInPlace } from './replaceHrefInPlace';

describe('replaceHrefInPlace (#1068)', () => {
  const router = { replace: vi.fn() };

  beforeEach(() => {
    router.replace.mockReset();
    window.history.replaceState(
      null,
      '',
      '/reservation/mentor?tab=history&reservationId=201'
    );
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('only rewrites the address on the same page, without a router navigation', () => {
    replaceHrefInPlace(router, '/reservation/mentor?tab=history');
    expect(window.location.pathname + window.location.search).toBe(
      '/reservation/mentor?tab=history'
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('navigates when the href is another page', () => {
    replaceHrefInPlace(router, '/reservation/mentee?tab=history');
    expect(router.replace).toHaveBeenCalledWith(
      '/reservation/mentee?tab=history',
      { scroll: false }
    );
    expect(window.location.pathname).toBe('/reservation/mentor');
  });
});
