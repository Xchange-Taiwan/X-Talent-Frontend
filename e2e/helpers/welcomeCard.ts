import { expect, type Locator, type Page } from '@playwright/test';

import { captureEvidence } from './evidence';

export interface WelcomeCardPose {
  transformStyle: string;
  /** `2d:<deg>` for a plain 2D matrix, `none` for identity, else the raw value. */
  pose: string;
}

/** Computed pose of the welcome card's rotating layer (#1004). */
export async function readWelcomeCardPose(
  layer: Locator
): Promise<WelcomeCardPose> {
  return layer.evaluate((node) => {
    const style = getComputedStyle(node);
    const match = /^matrix\(([^)]+)\)$/.exec(style.transform);
    if (!match) {
      return { transformStyle: style.transformStyle, pose: style.transform };
    }
    const [a, b, c, d, tx, ty] = match[1].split(',').map(Number);
    const isIdentity =
      a === 1 && b === 0 && c === 0 && d === 1 && tx === 0 && ty === 0;
    const degrees = Math.round(((Math.atan2(b, a) * 180) / Math.PI) * 10) / 10;
    return {
      transformStyle: style.transformStyle,
      pose: isIdentity ? 'none' : `2d:${degrees}`,
    };
  });
}

/**
 * #1004 blur fix (option B): once a flip has finished, the card rests on a
 * plain 2D rotation (a `matrix(`, never `matrix3d(`) in a flat context.
 */
export async function expectCardAtRest(
  layer: Locator,
  pose: string
): Promise<void> {
  await expect
    .poll(() => readWelcomeCardPose(layer), { timeout: 5_000 })
    .toEqual({ transformStyle: 'flat', pose });
}

interface WelcomeCardEvidenceTargets {
  /** The flip surface (`*-welcome-flip-card`). */
  flip: Locator;
  /** The rotating layer (`*-card-rotator`). */
  rotator: Locator;
  /** The back face (`*-card-back`). */
  back: Locator;
  /** Name + role + tags block on the front, for the 1:1 tilt crop. */
  identity: Locator;
}

/**
 * PR evidence of the welcome card at rest on its -1.5deg tilt (#1004).
 * `captureEvidence` forces reduced motion by default, which drops the tilt,
 * so motion is re-enabled, the pointer moved off the card (no hover lift)
 * and the shots taken with motion styles preserved. Captures front and back
 * at the current viewport (plus a 1:1 crop of the tilted name/tags when
 * `withCrop`); ends on the front face.
 */
export async function captureWelcomeCardAtRest(
  page: Page,
  prefix: string,
  { flip, rotator, back, identity }: WelcomeCardEvidenceTargets,
  { withCrop = false }: { withCrop?: boolean } = {}
): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(flip).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.move(0, 0);
  await expectCardAtRest(rotator, '2d:-1.5');
  await captureEvidence(page, `${prefix}-front`, {
    fullPage: true,
    preserveMotionStyles: true,
  });
  if (withCrop) {
    await captureEvidence(page, `${prefix}-front-tilt-crop`, {
      locator: identity,
      preserveMotionStyles: true,
    });
  }

  await flip.click();
  await expect(back).toHaveAttribute('aria-hidden', 'false');
  await page.mouse.move(0, 0);
  await expectCardAtRest(rotator, '2d:-1.5');
  await captureEvidence(page, `${prefix}-back`, {
    fullPage: true,
    preserveMotionStyles: true,
  });

  await flip.click();
  await expect(flip).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.move(0, 0);
  await expectCardAtRest(rotator, '2d:-1.5');
}

/**
 * Runs {@link captureWelcomeCardAtRest} at 1280 (with the 1:1 crop) and, when
 * evidence capture is on, again at 390x844; restores the viewport.
 */
export async function captureWelcomeCardAtRestBothViewports(
  page: Page,
  prefix: string,
  targets: WelcomeCardEvidenceTargets,
  captureMobile: boolean
): Promise<void> {
  const originalViewport = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 720 });
  await captureWelcomeCardAtRest(page, prefix, targets, { withCrop: true });
  if (captureMobile) {
    await page.setViewportSize({ width: 390, height: 844 });
    await captureWelcomeCardAtRest(page, prefix, targets);
  }
  if (originalViewport) await page.setViewportSize(originalViewport);
}
