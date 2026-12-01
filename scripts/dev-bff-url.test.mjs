// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { resolveCloudApiUrl } from './cloud/workspace-guard.mjs';
import {
  apiBaseUrlFromOpenApiUrl,
  DEFAULT_DEV_API_URL,
} from './dev-bff-url.mjs';

describe('apiBaseUrlFromOpenApiUrl', () => {
  it('returns null when BFF_OPENAPI_URL is not configured', () => {
    expect(apiBaseUrlFromOpenApiUrl(undefined)).toBeNull();
    expect(apiBaseUrlFromOpenApiUrl('')).toBeNull();
    expect(apiBaseUrlFromOpenApiUrl('   ')).toBeNull();
  });

  it('maps the spec URL to the /api base next to it', () => {
    expect(
      apiBaseUrlFromOpenApiUrl('https://x.example.com/dev/openapi.json')
    ).toBe('https://x.example.com/dev/api');
    expect(apiBaseUrlFromOpenApiUrl('https://x.example.com/dev/')).toBe(
      'https://x.example.com/dev/api'
    );
    expect(apiBaseUrlFromOpenApiUrl('https://x.example.com/dev/api')).toBe(
      'https://x.example.com/dev/api'
    );
  });

  it('is the same derivation the cloud workspace guard uses', () => {
    const spec = 'https://x.example.com/dev/openapi.json';
    expect(resolveCloudApiUrl({ BFF_OPENAPI_URL: spec })).toBe(
      apiBaseUrlFromOpenApiUrl(spec)
    );
    expect(resolveCloudApiUrl({})).toBe(DEFAULT_DEV_API_URL);
  });
});
