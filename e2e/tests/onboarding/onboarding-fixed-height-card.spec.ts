import { expect, type Locator, type Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { gotoMenteeOnboarding } from '../../helpers/menteeOnboarding';
import {
  measureOnboardingLayout,
  type OnboardingLayoutMeasurement,
} from '../../helpers/onboardingLayout';
import {
  checkFirstPosition,
  clickWizardNext,
  expectWizardStep,
} from '../../helpers/wizard';

/**
 * #1020: the onboarding card is one fixed height for every step, centred
 * between the fixed header and the site footer, and the button row has a
 * divider. The site footer starts one header height above the bottom of the
 * first screen and continues below it (#1067). Measured in a real browser on
 * the mocked mentee wizard (the unit tests cannot evaluate layout).
 */

const STEP_TITLES = ['個人資料', '職涯背景', '探索職位', '交流偏好'] as const;

/** Expected card height: 38rem at most, 92px clear of the top and bottom. */
function expectedCardHeight(innerHeight: number): number {
  return Math.min(608, Math.max(288, innerHeight - 2 * 92));
}

/** Walks the four mentee steps, measuring each page. */
async function measureEveryStep(
  page: Page
): Promise<OnboardingLayoutMeasurement[]> {
  const measurements: OnboardingLayoutMeasurement[] = [];
  const settle = () => page.waitForTimeout(700);

  await settle();
  measurements.push(await measureOnboardingLayout(page));

  await clickWizardNext(page);
  await expectWizardStep(page, STEP_TITLES[1]);
  await page.getByText('請選擇您的年資區間').click();
  await page.getByRole('option', { name: '1 年以下' }).click();
  await settle();
  measurements.push(await measureOnboardingLayout(page));

  await clickWizardNext(page);
  await expectWizardStep(page, STEP_TITLES[2]);
  await settle();
  measurements.push(await measureOnboardingLayout(page));

  await checkFirstPosition(page);
  await clickWizardNext(page);
  await expectWizardStep(page, STEP_TITLES[3]);
  await settle();
  measurements.push(await measureOnboardingLayout(page));
  return measurements;
}

/**
 * Focuses `field` and checks that its box, grown by the 2px focus ring, lies
 * inside the card's scrolling area, so the scroll edge never cuts the ring.
 */
async function expectFocusRingInsideScrollArea(
  page: Page,
  field: Locator,
  label: string
): Promise<void> {
  await field.focus();
  await expect(field, `${label} focused`).toBeFocused();
  const box = await field.boundingBox();
  const area = await page.getByTestId('step-form-scroll').boundingBox();
  expect(box, `${label} box`).not.toBeNull();
  expect(area, `${label} scroll area box`).not.toBeNull();
  const ring = { top: 2, right: 2, bottom: 2, left: 2 };
  expect(box!.x - ring.left, `${label} ring left`).toBeGreaterThanOrEqual(
    area!.x
  );
  expect(box!.y - ring.top, `${label} ring top`).toBeGreaterThanOrEqual(
    area!.y
  );
  expect(
    box!.x + box!.width + ring.right,
    `${label} ring right`
  ).toBeLessThanOrEqual(area!.x + area!.width);
  expect(
    box!.y + box!.height + ring.bottom,
    `${label} ring bottom`
  ).toBeLessThanOrEqual(area!.y + area!.height);
}

/** The visible, enabled controls of the current step, in tab order. */
function stepFields(page: Page): Locator {
  return page
    .getByTestId('step-form-scroll')
    .locator(
      'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [role="combobox"]:not([disabled]), [tabindex="0"]'
    )
    .filter({ visible: true });
}
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
] as const;

test.describe('onboarding fixed-height card above the site footer (#1020, #1067)', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.width}x${viewport.height}: every step has the same card height, centred between the header and the site footer`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await gotoMenteeOnboarding(page);
      const steps = await measureEveryStep(page);
      expect(steps).toHaveLength(STEP_TITLES.length);

      const height = expectedCardHeight(viewport.height);
      for (let i = 0; i < steps.length; i += 1) {
        const m = steps[i];
        const label = `step ${i + 1} (${STEP_TITLES[i]})`;

        // Same fixed height on every step (608px at 1440x900).
        expect(
          Math.abs(m.cardHeight - height),
          `${label} card height`
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(m.cardHeight - steps[0].cardHeight),
          `${label} vs step 1`
        ).toBeLessThanOrEqual(1);
        expect(Math.abs(m.cardTop - steps[0].cardTop)).toBeLessThanOrEqual(1);

        // Vertically centred between the header and the footer.
        expect(m.footerTop, `${label} footer`).not.toBeNull();
        expect(
          Math.abs(m.gapAbove - m.gapBelow),
          `${label} gap above ${m.gapAbove} / below ${m.gapBelow}`
        ).toBeLessThanOrEqual(1);

        // The card did not move when the site footer came back (#1067): the
        // footer starts one header height (70px) above the screen bottom.
        expect(
          Math.abs(m.footerTop! - (m.innerHeight - 70)),
          `${label} footer top`
        ).toBeLessThanOrEqual(1);
        expect(m.pageScrollWidth, `${label} page width`).toBeLessThanOrEqual(
          m.innerWidth
        );

        // The site footer, once.
        expect(m.footerCount).toBe(1);
        expect(m.hasSiteFooter).toBe(true);

        // Button row: 1px divider above it, buttons sit inside the card.
        expect(m.actions.borderTopWidth).toBe('1px');
        expect(m.actions.borderTopStyle).toBe('solid');
        for (const b of m.buttons) {
          // Mentee prototype: 82x44 (88 / 104 wide for longer labels), 14px,
          // also on a phone.
          expect(b.height, `${label} ${b.text} height`).toBeCloseTo(44, 0);
          expect(b.fontSize).toBe('14px');
          expect(b.width).toBeGreaterThanOrEqual(76);
          expect(b.width).toBeLessThanOrEqual(110);
        }
      }

      // Step 1 has only 下一步; steps 2-3 have 上一步 then 下一步; the last step
      // ends in 完成建立.
      expect(steps[0].buttons.map((b) => b.text)).toEqual(['下一步']);
      for (const m of steps.slice(1, 3)) {
        expect(m.buttons.map((b) => b.text)).toEqual(['上一步', '下一步']);
      }
      expect(steps[3].buttons.map((b) => b.text)).toEqual([
        '上一步',
        '完成建立',
      ]);

      if (viewport.width >= 1280) {
        // Desktop: 上一步 and 下一步 are pushed together to the right end.
        for (const m of steps) {
          const last = m.buttons[m.buttons.length - 1];
          expect(Math.abs(last.right - m.actions.right)).toBeLessThanOrEqual(1);
        }
        for (const m of steps.slice(1)) {
          const [prev, next] = m.buttons;
          expect(next.left - prev.right).toBeLessThanOrEqual(13);
          expect(prev.left).toBeGreaterThan(m.actions.right / 2);
        }
      } else {
        // Phone: 上一步 at the left end, 下一步 at the right end.
        for (const m of steps.slice(1)) {
          const [prev, next] = m.buttons;
          expect(Math.abs(prev.left - m.actions.left)).toBeLessThanOrEqual(1);
          expect(Math.abs(next.right - m.actions.right)).toBeLessThanOrEqual(1);
        }
      }

      await captureEvidence(
        page,
        `onboarding-fixed-card-${viewport.width}x${viewport.height}`
      );
    });
  }

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ] as const) {
    test(`${viewport.width}x${viewport.height}: the focus ring of the first and last field of steps 1 and 2 is not cut by the card's scroll area`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await gotoMenteeOnboarding(page);
      await page.waitForTimeout(700);

      // Step 1: first and last field.
      const step1 = stepFields(page);
      expect(await step1.count(), 'step 1 fields').toBeGreaterThan(1);
      await expectFocusRingInsideScrollArea(
        page,
        step1.first(),
        'step 1 first'
      );
      await expectFocusRingInsideScrollArea(page, step1.last(), 'step 1 last');

      // Step 2: a field (the year-range select is the first control).
      await clickWizardNext(page);
      await expectWizardStep(page, STEP_TITLES[1]);
      await page.waitForTimeout(700);
      const step2 = stepFields(page);
      expect(await step2.count(), 'step 2 fields').toBeGreaterThan(0);
      await expectFocusRingInsideScrollArea(
        page,
        step2.first(),
        'step 2 first'
      );
    });
  }
  test('the server HTML of /auth/onboarding already holds the site footer', async ({
    page,
  }) => {
    await gotoMenteeOnboarding(page);
    // The same request without running any script: what the server sent.
    const response = await page.request.get('/auth/onboarding');
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).toMatch(/<footer[^>]*class="bg-dark/);
    expect(html).not.toContain('© X-Talent');
  });

  test('the wizard shows the same footer as ordinary pages, and its internal links ask before leaving', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/mentor-pool');
    const siteFooter = page.locator('footer', { hasText: '隱私權政策' });
    await expect(siteFooter).toBeVisible();
    const ordinary = await siteFooter.boundingBox();
    const ordinaryText = await siteFooter.innerText();

    await gotoMenteeOnboarding(page);
    await expect(siteFooter).toBeVisible();
    expect(await siteFooter.innerText()).toBe(ordinaryText);
    const onWizard = await siteFooter.boundingBox();
    expect(Math.abs(onWizard!.height - ordinary!.height)).toBeLessThanOrEqual(
      1
    );

    await siteFooter.scrollIntoViewIfNeeded();
    await captureEvidence(page, 'onboarding-site-footer-1440');
    await siteFooter.getByRole('link', { name: '隱私權政策' }).click();
    await expect(
      page.getByRole('dialog', { name: '離開資料建立' })
    ).toBeVisible();
  });
});
