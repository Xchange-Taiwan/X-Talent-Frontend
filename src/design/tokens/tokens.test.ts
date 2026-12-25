import { describe, expect, it } from 'vitest';

import {
  buildTailwindColors,
  colorTokenGroups,
  colorTokens,
  formatTailwindCssVarColor,
  hexColors,
  rawColors,
  renderTokensCss,
  resolveTailwindColorPath,
  semanticColorTokens,
  type TailwindColorScale,
} from './color-values';
// @ts-expect-error - font.ts is a CommonJS module
import fonts from './font';
// @ts-expect-error - shadow.ts is a CommonJS module
import shadows from './shadow';

function getScaleValue(
  scale: TailwindColorScale,
  pathSegments: readonly string[]
): string | undefined {
  let current: string | TailwindColorScale | undefined = scale;
  for (const segment of pathSegments) {
    if (typeof current !== 'object' || current === undefined) {
      return undefined;
    }
    current = current[segment];
  }
  return typeof current === 'string' ? current : undefined;
}

describe('Design Tokens Configuration', () => {
  const colors = buildTailwindColors();

  describe('Canonical color registry and builders', () => {
    it('exports matching raw HSL and HEX maps for every canonical color token', () => {
      const tokenKeys = Object.keys(colorTokens);
      expect(tokenKeys.length).toBe(112);
      expect(Object.keys(rawColors)).toEqual(tokenKeys);
      expect(Object.keys(hexColors)).toEqual(tokenKeys);

      // #1015: the registration avatar dialog scrim is an opaque base color
      // used with an alpha modifier (`bg-avatar-scrim/[0.44]`), like
      // `avatar-overlay`; it renders as rgba(30, 32, 38, 0.44).
      expect(colorTokens['avatar-scrim']).toEqual({
        hsl: '225 11.8% 13.3%',
        hex: '#1E2026',
      });
      expect(getScaleValue(colors, ['avatar', 'scrim'])).toBe(
        'hsl(var(--color-avatar-scrim) / <alpha-value>)'
      );

      // #1060: onboarding wizard page background (Design Hub).
      expect(hexColors['background-onboarding']).toBe('#F8FAFB');

      // #1012: add-only history status badge fill (Design Hub .status-badge).
      expect(hexColors['background-status-done']).toBe('#F2F5F8');
      expect(hexColors['background-status-cancelled']).toBe('#F3F1F5');
      expect(rawColors['brand-500']).toBe('180 64% 48%');
      expect(hexColors['brand-500']).toBe('#2CCBCB');
      expect(colorTokens['brand-500']).toEqual({
        hsl: '180 64% 48%',
        hex: '#2CCBCB',
      });
    });

    it('should have the auth gradient stop colors in raw colors and Tailwind scale', () => {
      expect(rawColors['auth-gradient-1']).toBe('180 63% 95%');
      expect(rawColors['auth-gradient-2']).toBe('200 100% 91%');
      expect(rawColors['auth-gradient-3']).toBe('253 100% 95%');

      expect(getScaleValue(colors, ['auth-gradient', '1'])).toBe(
        'hsl(var(--color-auth-gradient-1) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['auth-gradient', '2'])).toBe(
        'hsl(var(--color-auth-gradient-2) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['auth-gradient', '3'])).toBe(
        'hsl(var(--color-auth-gradient-3) / <alpha-value>)'
      );
    });

    it('should have the mentor hero gradient stop colors in raw colors and Tailwind scale', () => {
      expect(rawColors['mentor-hero-gradient-1']).toBe('60 100% 97%');
      expect(rawColors['mentor-hero-gradient-2']).toBe('300 100% 98%');
      expect(rawColors['mentor-hero-gradient-3']).toBe('273 53% 97%');
      expect(rawColors['mentor-hero-gradient-4']).toBe('180 100% 95%');

      expect(getScaleValue(colors, ['mentor-hero-gradient', '1'])).toBe(
        'hsl(var(--color-mentor-hero-gradient-1) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['mentor-hero-gradient', '2'])).toBe(
        'hsl(var(--color-mentor-hero-gradient-2) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['mentor-hero-gradient', '3'])).toBe(
        'hsl(var(--color-mentor-hero-gradient-3) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['mentor-hero-gradient', '4'])).toBe(
        'hsl(var(--color-mentor-hero-gradient-4) / <alpha-value>)'
      );
    });

    it('should expose warm-yellow status warning surface, border, and text tokens (#734)', () => {
      expect(rawColors['status-warning-surface']).toBe('39 100% 95%');
      expect(rawColors['status-warning-border']).toBe('39 82% 84%');
      expect(rawColors['status-warning-text']).toBe('39 100% 27%');

      expect(getScaleValue(colors, ['status', 'warning', 'surface'])).toBe(
        'hsl(var(--color-status-warning-surface) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['status', 'warning', 'border'])).toBe(
        'hsl(var(--color-status-warning-border) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['status', 'warning', 'text'])).toBe(
        'hsl(var(--color-status-warning-text) / <alpha-value>)'
      );
    });

    it('exposes the soft error button surface and text tokens (#1061)', () => {
      expect(hexColors['status-error-surface']).toBe('#FEEFEC');
      expect(hexColors['status-error-text']).toBe('#A33018');
      expect(rawColors['status-error-surface']).toBe('10 90% 96.1%');
      expect(rawColors['status-error-text']).toBe('10.4 74.3% 36.7%');
      // The solid destructive fill is untouched.
      expect(hexColors['status-error-default']).toBe('#EE3911');

      expect(getScaleValue(colors, ['status', 'error', 'surface'])).toBe(
        'hsl(var(--color-status-error-surface) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['status', 'error', 'text'])).toBe(
        'hsl(var(--color-status-error-text) / <alpha-value>)'
      );
    });

    it('exposes the Design Hub v25 primary action fill as its own token (#1010)', () => {
      // --ds-action-primary-bg: #2DC4BF, not brand-500 (#2CCBCB).
      expect(hexColors['action-primary']).toBe('#2DC4BF');
      expect(rawColors['action-primary']).toBe('178 62.7% 47.3%');
      expect(hexColors['action-primary']).not.toBe(hexColors['brand-500']);
      expect(getScaleValue(colors, ['action', 'primary'])).toBe(
        'hsl(var(--color-action-primary) / <alpha-value>)'
      );
    });

    it('exposes profile page cover, action, selected, and social link tokens (#1006)', () => {
      expect(hexColors['profile-cover-1']).toBe('#E6F8FC');
      expect(hexColors['profile-cover-2']).toBe('#E8EFFF');
      expect(hexColors['profile-cover-3']).toBe('#ECE7FA');
      expect(hexColors['profile-action-border']).toBe('#D8DCE3');
      expect(hexColors['selected-surface']).toBe('#EEF8F6');
      expect(hexColors['selected-border']).toBe('#A9D5D0');
      expect(hexColors['social-link']).toBe('#187E80');
      expect(hexColors['social-link-unset']).toBe('#929BA6');

      expect(getScaleValue(colors, ['profile', 'action', 'border'])).toBe(
        'hsl(var(--color-profile-action-border) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['selected', 'surface'])).toBe(
        'hsl(var(--color-selected-surface) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['selected', 'border'])).toBe(
        'hsl(var(--color-selected-border) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['social-link', 'DEFAULT'])).toBe(
        'hsl(var(--color-social-link) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['social-link', 'unset'])).toBe(
        'hsl(var(--color-social-link-unset) / <alpha-value>)'
      );
    });

    it('preserves legacy camelCase landing tokens and compound background keys', () => {
      expect(getScaleValue(colors, ['navy'])).toBe(
        'hsl(var(--color-navy) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['logoBlue'])).toBe(
        'hsl(var(--color-logo-blue) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['bdBlue'])).toBe(
        'hsl(var(--color-bd-blue) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['marketingOrange'])).toBe(
        'hsl(var(--color-marketing-orange) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['landingPurpleLight'])).toBe(
        'hsl(var(--color-landing-purple-light) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['background', 'bottom-secondary'])).toBe(
        'hsl(var(--color-background-bottom-secondary) / <alpha-value>)'
      );
    });

    it('includes / <alpha-value> on background.DEFAULT and every semantic CSS variable alias (#903)', () => {
      expect(getScaleValue(colors, ['background', 'DEFAULT'])).toBe(
        'hsl(var(--background) / <alpha-value>)'
      );

      for (const [semanticKey, semanticDef] of Object.entries(
        semanticColorTokens
      )) {
        expect(rawColors[semanticDef.aliasOf]).toBeDefined();
        expect(getScaleValue(colors, semanticDef.tailwindPath)).toBe(
          `hsl(var(--${semanticKey}) / <alpha-value>)`
        );
      }
    });

    it('renders deterministic tokens.css output and validates malformed token inputs', () => {
      const renderedFirst = renderTokensCss(colorTokenGroups);
      const renderedSecond = renderTokensCss(colorTokenGroups);
      expect(renderedFirst).toBe(renderedSecond);
      expect(renderedFirst).toContain(
        '--color-background-white: 0 0% 100%; /* #FFFFFF */'
      );

      expect(() =>
        renderTokensCss([
          {
            comment: 'Invalid Key',
            tokens: {
              text_primary: { hsl: '225 12% 13%', hex: '#1E2026' },
            },
          },
        ])
      ).toThrow(/Invalid color token key/);

      expect(() =>
        renderTokensCss([
          {
            comment: 'Invalid HSL',
            tokens: {
              'text-primary': { hsl: '#1E2026', hex: '#1E2026' },
            },
          },
        ])
      ).toThrow(/Invalid HSL channel value/);

      expect(() =>
        renderTokensCss([
          {
            comment: 'Invalid HEX',
            tokens: {
              'text-primary': { hsl: '225 12% 13%', hex: '1E2026' },
            },
          },
        ])
      ).toThrow(/Invalid HEX value/);

      expect(() =>
        renderTokensCss([
          {
            tokens: { 'brand-500': { hsl: '180 64% 48%', hex: '#2CCBCB' } },
          },
          {
            tokens: { 'brand-500': { hsl: '180 64% 48%', hex: '#2CCBCB' } },
          },
        ])
      ).toThrow(/Duplicate color token key/);

      expect(() =>
        renderTokensCss([
          {
            comment: 'Broken */ comment',
            tokens: { 'brand-500': { hsl: '180 64% 48%', hex: '#2CCBCB' } },
          },
        ])
      ).toThrow(/Invalid color token group comment/);
    });

    it('guards against colliding Tailwind paths and unknown semantic aliases', () => {
      expect(() =>
        buildTailwindColors({
          groups: [
            {
              tokens: {
                'surface-base': { hsl: '0 0% 100%', hex: '#FFFFFF' },
                'surface-base-muted': { hsl: '0 0% 96%', hex: '#F5F5F5' },
              },
            },
          ],
          semanticTokens: {},
        })
      ).toThrow(/Tailwind color path collision/);

      expect(() =>
        buildTailwindColors({
          groups: [
            {
              tokens: {
                'brand-500': { hsl: '180 64% 48%', hex: '#2CCBCB' },
              },
            },
          ],
          semanticTokens: {
            primary: {
              aliasOf: 'nonexistent-token',
              tailwindPath: ['primary', 'DEFAULT'],
            },
          },
        })
      ).toThrow(/aliases unknown raw color token/);

      expect(() => formatTailwindCssVarColor('bad_var')).toThrow(
        /Invalid CSS custom property name/
      );
      expect(resolveTailwindColorPath('brand-500')).toEqual(['brand', '500']);
    });
  });

  describe('Shadow values', () => {
    it('should have the shadow-card token defined in shadow.ts', () => {
      expect(shadows.card).toBe('0 2px 12px rgba(0, 0, 0, 0.04)');
    });

    it('defines the teal three-layer welcome card shadow from the D-2 design (#1004)', () => {
      expect(shadows.welcomeCard).toBe(
        '0 2px 4px rgba(23, 58, 65, 0.063), 0 14px 28px -12px rgba(24, 59, 63, 0.22), 0 30px 54px -26px rgba(24, 59, 63, 0.208)'
      );
      expect(shadows.welcomeCardPortrait).toBe(
        '0 3px 6px rgba(23, 58, 65, 0.063)'
      );
    });
  });

  describe('Welcome card tokens (#1004)', () => {
    it('adds the card back gradient as new tokens without touching brand-800/900', () => {
      expect(hexColors['welcome-card-back-start']).toBe('#194E55');
      expect(hexColors['welcome-card-back-mid']).toBe('#123B45');
      expect(hexColors['welcome-card-back-end']).toBe('#12343D');
      expect(hexColors['brand-800']).toBe('#125151');
      expect(hexColors['brand-900']).toBe('#092929');
      expect(getScaleValue(colors, ['welcome-card', 'back-start'])).toBe(
        'hsl(var(--color-welcome-card-back-start) / <alpha-value>)'
      );
      expect(getScaleValue(colors, ['completion', 'task-icon-bg'])).toBe(
        'hsl(var(--color-completion-task-icon-bg) / <alpha-value>)'
      );
    });
  });

  describe('Welcome card mentor purple tokens (Jack 12/03, v76)', () => {
    it('adds the v76 mentor purple as new tokens and leaves the teal card tokens alone', () => {
      expect(hexColors['welcome-card-mentor-cover-start']).toBe('#F5F0FA');
      expect(hexColors['welcome-card-mentor-cover-mid']).toBe('#E8DCF4');
      expect(hexColors['welcome-card-mentor-cover-end']).toBe('#D8BFEE');
      expect(hexColors['welcome-card-mentor-back-start']).toBe('#6C4493');
      expect(hexColors['welcome-card-mentor-back-mid']).toBe('#4B2E68');
      expect(hexColors['welcome-card-mentor-back-end']).toBe('#3D2558');
      expect(hexColors['welcome-card-mentor-ink']).toBe('#6F3F99');
      expect(hexColors['welcome-card-mentor-tint']).toBe('#EBE6FF');
      expect(hexColors['welcome-card-mentor-orbit']).toBe('#E8D7FF');
      expect(hexColors['welcome-card-mentor-back-text']).toBe('#F0EAFA');
      expect(hexColors['welcome-card-ink']).toBe('#226C70');
      // Unused since the 12/03 back copy / purple services line (AI Review).
      expect(colorTokens).not.toHaveProperty('welcome-card-back-eyebrow');
      expect(colorTokens).not.toHaveProperty('welcome-card-service');
      expect(hexColors['welcome-card-back-start']).toBe('#194E55');
      expect(getScaleValue(colors, ['welcome-card', 'mentor-ink'])).toBe(
        'hsl(var(--color-welcome-card-mentor-ink) / <alpha-value>)'
      );
    });

    it('adds the purple-tinted mentor card, portrait and orbit shadows', () => {
      expect(shadows.welcomeCardMentor).toBe(
        '0 2px 4px rgba(72, 54, 83, 0.07), 0 14px 28px -12px rgba(90, 65, 108, 0.216), 0 30px 54px -26px rgba(76, 54, 95, 0.208)'
      );
      expect(shadows.welcomeCardMentorPortrait).toBe(
        '0 3px 6px rgba(72, 54, 83, 0.094)'
      );
      expect(shadows.welcomeCardMentorOrbit).toContain(
        'rgba(232, 215, 255, 0.055)'
      );
    });
  });

  describe('Font values', () => {
    it('should have the openSans token with a reasonable fallback stack', () => {
      expect(fonts.openSans).toEqual([
        "'Open Sans'",
        'ui-sans-serif',
        'system-ui',
        'sans-serif',
      ]);
    });
  });
});
