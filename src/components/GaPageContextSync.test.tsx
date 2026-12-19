import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({
  pathname: '/mentor-pool',
  search: '',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const syncGaPageContext = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics', () => ({ syncGaPageContext }));

import GaPageContextSync from './GaPageContextSync';

// X-Tracker #1047 (023-M2): the safe GA page context is synced on every SPA
// URL change, independently of the session-gated, pathname-deduped page_view.

describe('GaPageContextSync (X-Tracker #1047)', () => {
  beforeEach(() => {
    syncGaPageContext.mockClear();
    nav.pathname = '/mentor-pool';
    nav.search = '';
  });

  it('syncs on mount and renders nothing', () => {
    const { container } = render(<GaPageContextSync />);
    expect(container).toBeEmptyDOMElement();
    expect(syncGaPageContext).toHaveBeenCalledTimes(1);
  });

  it('syncs again on a query-only change (T5/T6)', () => {
    const { rerender } = render(<GaPageContextSync />);
    nav.search = 'sort_by=popularity';
    rerender(<GaPageContextSync />);
    expect(syncGaPageContext).toHaveBeenCalledTimes(2);
  });

  it('syncs again on a pathname change', () => {
    const { rerender } = render(<GaPageContextSync />);
    nav.pathname = '/profile/123';
    rerender(<GaPageContextSync />);
    expect(syncGaPageContext).toHaveBeenCalledTimes(2);
  });

  it('does not sync again when neither pathname nor query changed', () => {
    const { rerender } = render(<GaPageContextSync />);
    rerender(<GaPageContextSync />);
    expect(syncGaPageContext).toHaveBeenCalledTimes(1);
  });
});
