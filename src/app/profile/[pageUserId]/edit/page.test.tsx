import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ order: [] as string[] }));

vi.mock('next/server', () => ({
  connection: vi.fn(async () => {
    calls.order.push('connection');
  }),
}));

vi.mock('@/services/profile/tagCatalog.server', () => ({
  fetchTagCatalogServer: vi.fn(async () => {
    calls.order.push('fetchTagCatalog');
    return { position: [] };
  }),
}));

vi.mock('./container', () => ({
  default: () => null,
}));

import Page from './page';

describe('profile edit page (#1020)', () => {
  beforeEach(() => {
    calls.order = [];
  });

  it('opts into per-request rendering before it reads anything, so SiteFooter sees ?mentor-onboarding in the server HTML', async () => {
    const element = await Page({
      params: Promise.resolve({ pageUserId: '78' }),
    });

    expect(calls.order).toEqual(['connection', 'fetchTagCatalog']);
    expect(element.props).toMatchObject({ pageUserId: '78' });
  });
});
