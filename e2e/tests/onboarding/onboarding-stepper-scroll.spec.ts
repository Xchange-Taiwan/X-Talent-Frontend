import { expect, type Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { expectOnboardingAccountLoaded } from '../../helpers/menteeOnboarding';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';
import {
  checkFirstPosition,
  clickWizardNext,
  clickWizardPrev,
  expectCardTopBelowHeader,
  expectWizardStep,
  measureStepCard,
  pickFirstCategoryOption,
  scrollToBottom,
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
  {
    withBanner = false,
    catalog = WIZARD_TAG_CATALOG,
  }: { withBanner?: boolean; catalog?: unknown } = {}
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
    body: catalog,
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
  await expectOnboardingAccountLoaded(page);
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
  await checkFirstPosition(page);
  await scrollToBottom(page);
  await clickWizardNext(page);
  await expectCardTopBelowHeader(page, '交流偏好');

  // 上一步 from the bottom of step 4 → 3 → 2 → 1
  await scrollToBottom(page);
  await clickWizardPrev(page);
  await expectCardTopBelowHeader(page, '探索職位');
  await captureEvidence(page, `${evidencePrefix}-after-prev`);

  await scrollToBottom(page);
  await clickWizardPrev(page);
  await expectCardTopBelowHeader(page, '職涯背景');

  await scrollToBottom(page);
  await clickWizardPrev(page);
  await expectCardTopBelowHeader(page, '個人資料');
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
      .poll(async () => (await measureStepCard(page)).bannerHeight)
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
    const m = await measureStepCard(page);
    expect(m.cardGap).toBeGreaterThanOrEqual(0);
  });
});

/**
 * #1015: progress bar, card width and step animation follow Bonny's 12/09
 * prototypes, in a real browser (the unit tests cannot evaluate container
 * queries or computed animations).
 */
test.describe('onboarding progress bar, card width and step animation (#1015)', () => {
  // The desktop viewport can include a classic scrollbar, so card widths are
  // compared within 2px.
  const CARD_WIDTH_TOLERANCE = 2;

  async function cardWidth(page: Page): Promise<number> {
    return page.evaluate(
      () =>
        document
          .querySelector('[data-testid="step-form-card"]')!
          .getBoundingClientRect().width
    );
  }

  test('desktop 1280: numbered stepper shown, compact bar hidden, 928px card', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoOnboarding(page);

    await expect(page.getByTestId('step-stepper')).toBeVisible();
    await expect(page.getByTestId('step-progress-compact')).toBeHidden();
    await expect(page.getByTestId('step-segment-profile')).toBeHidden();
    expect(Math.abs((await cardWidth(page)) - 928)).toBeLessThanOrEqual(
      CARD_WIDTH_TOLERANCE
    );
    await captureEvidence(page, 'onboarding-progress-desktop-1280');
  });

  test('mobile 390: compact caption and 4px segments shown, stepper hidden, card fills the width', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoOnboarding(page);

    await expect(page.getByTestId('step-progress-compact')).toBeVisible();
    await expect(page.getByTestId('step-stepper')).toBeHidden();
    const segments = page.locator('[data-testid^="step-segment-"]');
    await expect(segments).toHaveCount(4);
    for (let i = 0; i < 4; i += 1) {
      await expect(segments.nth(i)).toBeVisible();
      const box = await segments.nth(i).boundingBox();
      expect(box?.height).toBeCloseTo(4, 0);
    }
    const width = await cardWidth(page);
    expect(width).toBeGreaterThan(330);
    expect(width).toBeLessThanOrEqual(390);
    await captureEvidence(page, 'onboarding-progress-mobile-390');
  });

  test('step content cross-fades by default and does not animate with reduced motion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoOnboarding(page);
    const animationName = () =>
      page
        .getByTestId('step-form-page')
        .evaluate((el) => getComputedStyle(el).animationName);

    expect(await animationName()).toBe('step-crossfade');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await animationName()).toBe('none');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await animationName()).toBe('step-crossfade');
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

/**
 * Sets a form value through react-hook-form, found via the React fiber of
 * the wizard's <form> (StepForm receives `form` as a prop). Used to put the
 * form into a state the UI cannot reach directly (an emptied 地區), so the
 * real 完成建立 jump-back can be exercised end to end.
 */
async function setWizardFormValue(
  page: Page,
  name: string,
  value: unknown
): Promise<void> {
  const ok = await page.evaluate(
    ({ name: fieldName, value: fieldValue }) => {
      const formEl = document.querySelector('form');
      if (!formEl) return false;
      const fiberKey = Object.keys(formEl).find((key) =>
        key.startsWith('__reactFiber$')
      );
      type Fiber = {
        memoizedProps?: {
          form?: { setValue?: (n: string, v: unknown) => void };
        };
        return?: Fiber;
      };
      let fiber = fiberKey
        ? ((formEl as unknown as Record<string, Fiber>)[fiberKey] as Fiber)
        : undefined;
      while (fiber && !fiber.memoizedProps?.form?.setValue) {
        fiber = fiber.return;
      }
      const setValue = fiber?.memoizedProps?.form?.setValue;
      if (!setValue) return false;
      setValue(fieldName, fieldValue);
      return true;
    },
    { name, value }
  );
  expect(ok).toBe(true);
}

test.describe('完成建立 jumps back to an invalid step (#1003, #1005)', () => {
  for (const { label, viewport, withBanner } of [
    {
      label: '390px',
      viewport: { width: 390, height: 844 },
      withBanner: false,
    },
    {
      label: '390px with banner',
      viewport: { width: 390, height: 844 },
      withBanner: true,
    },
    {
      label: '1280px',
      viewport: { width: 1280, height: 720 },
      withBanner: false,
    },
  ]) {
    test(`${label}: lands on 職涯背景 with the emptied 地區 focused, invalid and fully visible below the header`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await gotoOnboarding(page, { withBanner });

      // Walk to the last step with valid data.
      await clickWizardNext(page);
      await expectWizardStep(page, '職涯背景');
      await page.getByText('請選擇您的年資區間').click();
      await page.getByRole('option', { name: '1 年以下' }).click();
      await clickWizardNext(page);
      await expectWizardStep(page, '探索職位');
      await checkFirstPosition(page);
      await clickWizardNext(page);
      await expectWizardStep(page, '交流偏好');
      await pickFirstCategoryOption(page, '新增技能');
      await pickFirstCategoryOption(page, '新增主題');

      // 地區 becomes empty while the user is on the last step.
      await setWizardFormValue(page, 'location', '');

      await scrollToBottom(page);
      await clickWizardNext(page, '完成建立');

      const heading = page.getByRole('heading', {
        level: 2,
        name: '職涯背景',
      });
      await expect(heading).toBeVisible({ timeout: 15_000 });
      const location = page.locator('#location').getByRole('combobox');
      await expect(location).toHaveAttribute('aria-invalid', 'true');
      await expect(location).toBeFocused();
      await expect(heading).not.toBeFocused();
      await expect(page.getByText('請選擇地區')).toBeVisible();

      await page.waitForTimeout(600);
      const m = await page.evaluate(() => {
        const headerBottom =
          document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
        const field = document
          .getElementById('location')
          ?.getBoundingClientRect();
        const card = document
          .querySelector('[data-testid="step-form-card"]')
          ?.getBoundingClientRect();
        return {
          headerBottom,
          fieldTop: field?.top ?? -9999,
          fieldBottom: field?.bottom ?? 9999,
          cardTop: card?.top ?? -9999,
          viewportHeight: window.innerHeight,
        };
      });
      // The whole field (title, control, error) is in view below the header.
      expect(m.fieldTop).toBeGreaterThanOrEqual(m.headerBottom);
      expect(m.fieldBottom).toBeLessThanOrEqual(m.viewportHeight);
      const cardGap = m.cardTop - m.headerBottom;
      if (cardGap >= 0) {
        // The field fits below the card top, so the card (progress bar and
        // step title) sits just below the header (16px, or less scroll when
        // the page is already at the top).
        // The fixed-height card is centred between header and footer (#1020),
        // so up to ~50px of air can sit above it.
        expect(cardGap).toBeLessThanOrEqual(64);
      } else {
        // It does not fit: the field itself sits 16px below the header.
        const gap = m.fieldTop - m.headerBottom;
        expect(gap).toBeGreaterThanOrEqual(16 - 1);
        expect(gap).toBeLessThanOrEqual(32);
      }
      await captureEvidence(
        page,
        `stepper-jump-back-${label.replace(/\W+/g, '-')}`
      );
    });
  }
});

/** WIZARD_TAG_CATALOG with the real position catalog's size (6 groups, 40
 * positions), so the step-3 list is long enough to scroll (#1014). */
const POSITION_GROUP_SIZES = [4, 3, 6, 5, 7, 15];
const LONG_POSITION_CATALOG = {
  ...WIZARD_TAG_CATALOG,
  data: {
    ...WIZARD_TAG_CATALOG.data,
    catalogs: {
      ...WIZARD_TAG_CATALOG.data.catalogs,
      position: {
        kind: 'position',
        groups: POSITION_GROUP_SIZES.map((size, g) => ({
          language: 'zh_TW',
          subject_group: `group_${g}`,
          subject: `職位分組 ${g + 1}`,
          leaves: Array.from({ length: size }, (_, i) => ({
            tag_id: 1000 + g * 100 + i,
            language: 'zh_TW',
            subject_group: `position_${g}_${i}`,
            subject: `職位 ${g + 1}-${i + 1}`,
          })),
        })),
      },
    },
  },
};

/** Onboarding with the long catalog, walked to step 3 (探索職位). */
async function gotoPositionsStep(
  page: Page,
  { withBanner = false }: { withBanner?: boolean } = {}
): Promise<void> {
  await gotoOnboarding(page, { catalog: LONG_POSITION_CATALOG, withBanner });
  await clickWizardNext(page);
  await expectWizardStep(page, '職涯背景');
  await page.getByText('請選擇您的年資區間').click();
  await page.getByRole('option', { name: '1 年以下' }).click();
  await clickWizardNext(page);
  // Waits for the step change's smooth scroll to settle, with the card top
  // and progress bar below the header.
  await expectCardTopBelowHeader(page, '探索職位');
}

/** Distinct left edges of the position groups: one per column. */
async function groupColumnLefts(page: Page): Promise<number[]> {
  const lefts = await page
    .getByTestId('inline-category-checklist')
    .getByRole('group')
    .evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().left))
    );
  return Array.from(new Set(lefts)).sort((a, b) => a - b);
}

/**
 * Whether the element's box lies inside the visible box of the step card's
 * scrolling area (#1020: the whole step scrolls there, not just the list).
 */
function rowInsideList(el: Element): boolean {
  const listEl = el.closest('[data-testid="step-form-scroll"]')!;
  const box = listEl.getBoundingClientRect();
  const row = (el.closest('label') ?? el).getBoundingClientRect();
  return (
    row.top >= box.top - 0.5 &&
    row.bottom <= box.bottom + 0.5 &&
    row.left >= box.left - 0.5 &&
    row.right <= box.right + 0.5
  );
}

test.describe('探索職位 on-page checklist (#1014, #1020)', () => {
  // The card is a fixed-height frame (#1020): the whole step scrolls inside
  // it, 上一步 / 下一步 stay at its bottom, and the page never scrolls, also
  // on short screens (the card shrinks instead).
  const cases = [
    { width: 390, height: 844, columns: 1, withBanner: false },
    { width: 1440, height: 900, columns: 2, withBanner: false },
    { width: 1366, height: 768, columns: 2, withBanner: false },
    { width: 1366, height: 768, columns: 2, withBanner: true },
    { width: 1280, height: 720, columns: 2, withBanner: false },
    { width: 360, height: 640, columns: 1, withBanner: false },
  ];
  for (const c of cases) {
    const name = `${c.width}x${c.height}${c.withBanner ? ' + banner' : ''}`;
    test(`${name}: ${c.columns} column(s), only the card content scrolls, 下一步 stays on screen, focused row stays inside the card's scroll area`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: c.width, height: c.height });
      await gotoPositionsStep(page, { withBanner: c.withBanner });
      if (c.withBanner) {
        expect((await measureStepCard(page)).bannerHeight).toBeGreaterThan(0);
      }

      const list = page.getByTestId('inline-category-checklist');
      const scrollArea = page.getByTestId('step-form-scroll');
      await expect(list.getByRole('checkbox')).toHaveCount(40);
      // The list has no height cap of its own any more: the card's content
      // area scrolls, the list shows all 40 rows in it.
      const listSizes = await list.evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      }));
      expect(listSizes.scrollHeight).toBeLessThanOrEqual(
        listSizes.clientHeight + 1
      );
      const areaSizes = await scrollArea.evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      }));
      expect(areaSizes.scrollHeight).toBeGreaterThan(areaSizes.clientHeight);

      // The whole card is on the first screen; only the site footer continues
      // below it (#1067).
      const cardBox = await page.getByTestId('step-form-card').boundingBox();
      expect(cardBox!.y + cardBox!.height).toBeLessThanOrEqual(c.height);

      // Two columns from `sm` up, one on phones; the second column sits to
      // the right of the first.
      const lefts = await groupColumnLefts(page);
      expect(lefts).toHaveLength(c.columns);

      // Wheel-scroll the card content to its end like a user: the window
      // must not move, and the card top stays below the header.
      const pageScrollY = () => page.evaluate(() => window.scrollY);
      const scrollYBefore = await pageScrollY();
      await scrollArea.hover();
      await page.mouse.wheel(0, 5000);
      await expect
        .poll(() =>
          scrollArea.evaluate(
            (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1
          )
        )
        .toBe(true);
      expect(await pageScrollY()).toBe(scrollYBefore);
      const m = await measureStepCard(page);
      expect(m.cardGap).toBeGreaterThanOrEqual(0);
      // 上一步 / 下一步 are fixed at the card bottom, fully on screen.
      const next = page.getByRole('button', { name: '下一步', exact: true });
      await expect(next).toBeInViewport({ ratio: 1 });
      const nextBox = await next.boundingBox();
      expect(nextBox).not.toBeNull();
      expect(nextBox!.y + nextBox!.height).toBeLessThanOrEqual(c.height);

      // Keyboard: from the top, Tab through all 40 checkboxes. Each focused
      // row (rows below the fold included) is scrolled fully into the
      // card's scroll area (the focus ring is drawn inset on the row, so the
      // row's box is what must fit), and the page never moves.
      await scrollArea.evaluate((el) => {
        el.scrollTop = 0;
      });
      const boxes = list.getByRole('checkbox');
      const pageYForTabbing = await pageScrollY();
      await boxes.first().focus();
      for (let i = 0; i < 40; i++) {
        if (i > 0) await page.keyboard.press('Tab');
        const focused = boxes.nth(i);
        await expect(focused).toBeFocused();
        expect(await focused.evaluate(rowInsideList), `row ${i + 1}`).toBe(
          true
        );
      }
      expect(await pageScrollY()).toBe(pageYForTabbing);
      // One inset ring on the focused row, none on the checkbox itself.
      const ring = await boxes.last().evaluate((el) => ({
        row: getComputedStyle(el.closest('label')!).boxShadow,
        box: getComputedStyle(el).boxShadow,
      }));
      expect(ring.row).toContain('inset');
      // brand-700 rgb(26, 122, 122) only on the row, never on the checkbox.
      expect(ring.row).toContain('rgb(26, 122, 122)');
      // The checkbox keeps a 0px ring layer (ring-0), so check widths, not
      // colours: none of its shadow layers has a spread.
      expect(ring.box).not.toMatch(/0px 0px 0px [1-9]/);
      await captureEvidence(
        page,
        `onboarding-step3-checklist-${c.width}x${c.height}${c.withBanner ? '-banner' : ''}`
      );
    });
  }

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1366, height: 768 },
  ]) {
    test(`${viewport.width}x${viewport.height}: an empty 下一步 with the card content scrolled down shows the error and brings the first checkbox into the card's view`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await gotoPositionsStep(page);
      const list = page.getByTestId('inline-category-checklist');
      await page.getByTestId('step-form-scroll').evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      const first = list.getByRole('checkbox').first();
      expect(await first.evaluate(rowInsideList)).toBe(false);

      await page.getByRole('button', { name: '下一步', exact: true }).click();
      await expect(page.getByText('請至少選擇一個職位')).toBeVisible();
      await expectWizardStep(page, '探索職位');
      await expect(first).toBeFocused();
      await expect
        .poll(() => first.evaluate(rowInsideList), { timeout: 3_000 })
        .toBe(true);
      // Once any smooth scroll settles, the list itself is on screen below
      // the header.
      await expect
        .poll(
          async () => {
            const b = await list.boundingBox();
            const m = await measureStepCard(page);
            return (
              b !== null && b.y >= m.headerBottom - 0.5 && b.y < viewport.height
            );
          },
          { timeout: 3_000 }
        )
        .toBe(true);

      // Checking it clears the error.
      await page.keyboard.press('Space');
      await expect(first).toBeChecked();
      await expect(page.getByText('請至少選擇一個職位')).toHaveCount(0);
      await captureEvidence(
        page,
        `onboarding-step3-empty-next-${viewport.width}x${viewport.height}`
      );
    });
  }
});
