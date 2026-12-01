import { expect, type Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';
import {
  clickWizardNext,
  expectWizardStep,
  pickFirstCategoryOption,
  WIZARD_TAG_CATALOG,
} from '../../helpers/wizard';

/**
 * #1003: after 下一步 / 上一步 the wizard scrolls back to the card top, and the
 * card top (with the progress bar) must sit below the fixed header (+ the
 * announcement banner when one is shown), not underneath it.
 * #1005: a failed 下一步 moves focus to the first invalid field, whose select
 * trigger turns red, also clear of the header.
 */

const MOCK_COUNTRIES = { code: '0', msg: 'ok', data: { TWN: '台灣' } };
const MOCK_INDUSTRIES = {
  code: '0',
  msg: 'ok',
  data: {
    professions: [
      {
        id: 1,
        subject_group: 'TECH',
        subject: '科技業',
        category: 'INDUSTRY',
        language: 'zh_TW',
        profession_metadata: { desc: '', icon: '' },
      },
    ],
  },
};
const EMPTY_INTERESTS = {
  code: '0',
  msg: 'ok',
  data: { interests: [], language: 'zh_TW' },
};

async function gotoOnboarding(
  page: Page,
  { withBanner = false }: { withBanner?: boolean } = {}
): Promise<void> {
  await seedMockAuthSession(page, {
    id: '1',
    name: 'Test User',
    onBoarding: false,
    isMentor: false,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/countries/, {
    body: MOCK_COUNTRIES,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/industries/, {
    body: MOCK_INDUSTRIES,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/tags\/catalog/, {
    body: WIZARD_TAG_CATALOG,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/interests/, {
    body: EMPTY_INTERESTS,
  });
  if (withBanner) {
    await page.route(/\/api\/announcement/, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          enabled: true,
          message:
            '系統將於今晚 23:00 進行例行性維護，預計暫停服務 30 分鐘，造成不便敬請見諒。',
          maintenanceTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        }),
      })
    );
  }
  await page.goto('/auth/onboarding');
  await expectWizardStep(page, '個人資料');
}

/** Card top and progress bar top minus the fixed header's bottom edge. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector('header');
    const progress = document.querySelector('[role="progressbar"]');
    const card =
      document.querySelector('[data-testid="step-form-card"]') ??
      progress?.parentElement;
    const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
    return {
      headerBottom,
      cardGap: (card?.getBoundingClientRect().top ?? -9999) - headerBottom,
      progressGap:
        (progress?.getBoundingClientRect().top ?? -9999) - headerBottom,
      progressBottom: progress?.getBoundingClientRect().bottom ?? 9999,
      viewportHeight: window.innerHeight,
      bannerHeight: parseFloat(
        document.documentElement.style.getPropertyValue('--banner-height') ||
          '0'
      ),
    };
  });
}

/** Waits for the (smooth) scroll to settle with the card top below the header. */
async function expectCardTopBelowHeader(page: Page, step: string) {
  await expectWizardStep(page, step);
  await expect
    .poll(async () => (await measure(page)).cardGap, { timeout: 5_000 })
    .toBeGreaterThanOrEqual(0);
  // Let any remaining smooth scroll finish, then check the final position.
  await page.waitForTimeout(600);
  const m = await measure(page);
  expect(m.cardGap).toBeGreaterThanOrEqual(0);
  expect(m.progressGap).toBeGreaterThan(0);
  expect(m.progressBottom).toBeLessThan(m.viewportHeight);
  // Keyboard / screen-reader users land on the new step title.
  await expect(
    page.getByRole('heading', { level: 2, name: step })
  ).toBeFocused();
  return m;
}

async function scrollToBottom(page: Page) {
  await page.evaluate(() =>
    window.scrollTo({ top: document.documentElement.scrollHeight })
  );
}

async function walkStepsAndBack(page: Page, evidencePrefix: string) {
  // Step 1 → 2
  await scrollToBottom(page);
  await clickWizardNext(page);
  await expectCardTopBelowHeader(page, '職涯背景');

  // Step 2: fill 工作年資, then → 3
  await page.getByText('請選擇您的年資區間').click();
  await page.getByRole('option', { name: '1 年以下' }).click();
  await scrollToBottom(page);
  await clickWizardNext(page);
  await expectCardTopBelowHeader(page, '探索職位');
  await captureEvidence(page, `${evidencePrefix}-after-next`);

  // Step 3: pick a position, then → 4 (the longest page)
  await pickFirstCategoryOption(page, '新增職位');
  await scrollToBottom(page);
  await clickWizardNext(page);
  await expectCardTopBelowHeader(page, '交流偏好');

  // 上一步 from the bottom of step 4 → 3 → 2
  await scrollToBottom(page);
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '上一步', exact: true }).click();
  await expectCardTopBelowHeader(page, '探索職位');
  await captureEvidence(page, `${evidencePrefix}-after-prev`);

  await scrollToBottom(page);
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '上一步', exact: true }).click();
  await expectCardTopBelowHeader(page, '職涯背景');
}

test.describe('onboarding stepper scroll (#1003)', () => {
  test('desktop 1280: card top and progress bar stay below the fixed header after 下一步 and 上一步', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 640 });
    await gotoOnboarding(page);
    await walkStepsAndBack(page, 'stepper-scroll-desktop');
  });

  test('mobile 390: card top and progress bar stay below the fixed header after 下一步 and 上一步', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoOnboarding(page);
    await walkStepsAndBack(page, 'stepper-scroll-mobile');
  });

  test('mobile 390 with the announcement banner: the card clears header + banner', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoOnboarding(page, { withBanner: true });
    await expect
      .poll(async () => (await measure(page)).bannerHeight)
      .toBeGreaterThan(0);

    await scrollToBottom(page);
    await clickWizardNext(page);
    const m = await expectCardTopBelowHeader(page, '職涯背景');
    // The header sits below the banner, so its bottom is 70px + banner.
    expect(m.headerBottom).toBeCloseTo(70 + m.bannerHeight, 0);
    await captureEvidence(page, 'stepper-scroll-mobile-banner');
  });

  test('reduced motion: jumps (no smooth scroll) straight to the card top', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoOnboarding(page);
    await scrollToBottom(page);
    await clickWizardNext(page);
    await expectWizardStep(page, '職涯背景');
    // No smooth animation: the final position is there on the next frame.
    await page.waitForTimeout(100);
    const m = await measure(page);
    expect(m.cardGap).toBeGreaterThanOrEqual(0);
  });
});

test.describe('failed 下一步 on 職涯背景 (#1005)', () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 720 },
  ]) {
    test(`${viewport.width}px: focuses the first invalid select, shows a red border and keeps it below the header`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await gotoOnboarding(page);
      await clickWizardNext(page);
      await expectWizardStep(page, '職涯背景');

      await scrollToBottom(page);
      await clickWizardNext(page);

      const years = page.locator('#years_of_experience').getByRole('combobox');
      await expect(years).toHaveAttribute('aria-invalid', 'true');
      await expect(years).toBeFocused();
      await expect(years).toHaveCSS('border-top-color', 'rgb(238, 57, 17)');
      await expect(page.getByText('請選擇您的年資區間').first()).toBeVisible();

      await page.waitForTimeout(600);
      const gap = await page.evaluate(() => {
        const header = document.querySelector('header');
        const field = document.getElementById('years_of_experience');
        return (
          (field?.getBoundingClientRect().top ?? -9999) -
          (header?.getBoundingClientRect().bottom ?? 0)
        );
      });
      expect(gap).toBeGreaterThanOrEqual(0);
      await captureEvidence(page, `stepper-invalid-select-${viewport.width}`);
    });
  }
});
