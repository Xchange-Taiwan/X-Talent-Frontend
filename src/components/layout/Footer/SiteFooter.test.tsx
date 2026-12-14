import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({
  pathname: '/',
  search: '',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

import { SiteFooter } from './SiteFooter';

function renderAt(pathname: string, search = '') {
  navigation.pathname = pathname;
  navigation.search = search;
  return render(
    <SiteFooter>
      <footer data-testid="full-footer">全站 Footer</footer>
    </SiteFooter>
  );
}

describe('SiteFooter (#1020)', () => {
  beforeEach(() => {
    navigation.pathname = '/';
    navigation.search = '';
  });

  it('keeps the full site footer on ordinary pages', () => {
    renderAt('/');

    expect(screen.getByTestId('full-footer')).toBeInTheDocument();
    expect(screen.queryByText('© X-Talent')).not.toBeInTheDocument();
  });

  it('keeps the full site footer on the normal profile editor and other auth pages', () => {
    for (const [pathname, search] of [
      ['/profile/78/edit', ''],
      ['/profile/78/edit', 'tab=links'],
      ['/auth/signin', ''],
    ] as const) {
      const { unmount } = renderAt(pathname, search);
      expect(screen.getByTestId('full-footer')).toBeInTheDocument();
      unmount();
    }
  });

  it('shows only the one-line footer on the mentee onboarding wizard', () => {
    renderAt('/auth/onboarding');

    expect(screen.getByText('© X-Talent')).toBeInTheDocument();
    expect(screen.queryByTestId('full-footer')).not.toBeInTheDocument();
    expect(screen.getAllByRole('contentinfo')).toHaveLength(1);
  });

  it('shows only the one-line footer on first-time mentor creation', () => {
    renderAt('/profile/78/edit', 'mentor-onboarding=true');

    expect(screen.getByText('© X-Talent')).toBeInTheDocument();
    expect(screen.queryByTestId('full-footer')).not.toBeInTheDocument();
  });
});
