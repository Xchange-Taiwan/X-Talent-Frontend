import { describe, expect, it } from 'vitest';

import tailwindConfig from '../../../tailwind.config.js';

interface TailwindExtend {
  keyframes: Record<string, Record<string, Record<string, string | number>>>;
  animation: Record<string, string>;
  boxShadow: Record<string, string>;
}

const extend = (
  tailwindConfig as unknown as { theme: { extend: TailwindExtend } }
).theme.extend;

describe('onboarding step change animation (#1015, Bonny 12/09 prototype)', () => {
  it('fades the new step from 55% to 100% opacity, with no movement', () => {
    const keyframes = extend.keyframes['step-crossfade'];
    expect(keyframes.from).toEqual({ opacity: '0.55' });
    expect(keyframes.to).toEqual({ opacity: '1' });
  });

  it('runs 140ms ease-out', () => {
    expect(extend.animation['step-crossfade']).toBe(
      'step-crossfade 140ms ease-out'
    );
  });

  it('exposes the prototype card shadow as a token', () => {
    expect(extend.boxShadow['onboarding-card']).toBe(
      '0 2px 8px rgba(29, 31, 37, 0.06)'
    );
  });
});
