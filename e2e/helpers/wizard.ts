import { expect, type Page } from '@playwright/test';

/**
 * Helpers for the multi-step forms built on StepFormShell
 * (首次建立導師資料 #992, 註冊新手引導 #993).
 */

/**
 * Mentee step 3 shows the prototype's question as its h2 (#1021); the step
 * itself is still called 探索職位 in the stepper.
 */
const STEP_HEADING_NAMES: Record<string, string> = {
  探索職位: '你想探索什麼職位？',
};

function stepHeadingName(title: string): string {
  return STEP_HEADING_NAMES[title] ?? title;
}

/** Asserts the wizard is showing the step with this title. */
export async function expectWizardStep(
  page: Page,
  title: string
): Promise<void> {
  await expect(
    page.getByRole('heading', { level: 2, name: stepHeadingName(title) })
  ).toBeVisible({ timeout: 15_000 });
}

/**
 * Presses 下一步 / 完成建立. The wizard ignores clicks for a short settle
 * window right after a page change (so a double click cannot skip a page),
 * so wait it out like a user reading the new page would.
 */
export async function clickWizardNext(
  page: Page,
  name = '下一步'
): Promise<void> {
  await page.waitForTimeout(450);
  await page.getByRole('button', { name, exact: true }).click();
}

/** Mentee onboarding step 2: 地區 starts empty (#1008), so pick 台灣. */
export async function pickOnboardingLocation(page: Page): Promise<void> {
  const location = page.locator('#location').getByRole('combobox');
  await expect(location).toHaveText('請選擇');
  await location.click();
  await page.getByRole('option', { name: '台灣' }).click();
  await expect(location).toHaveText('台灣');
}

/** Fills the two required fields of mentee step 2 (地區 and 工作年資). */
export async function fillCareerStep(page: Page): Promise<void> {
  await pickOnboardingLocation(page);
  await page.locator('#years_of_experience').getByRole('combobox').click();
  await page.getByRole('option', { name: '1 年以下' }).click();
}

/**
 * Opens an onboarding category picker by its add button (e.g. 新增技能),
 * which is a dialog with every group expanded (#1021), picks the first
 * option and closes it with 完成.
 */
export async function pickFirstCategoryOption(
  page: Page,
  addLabel: string
): Promise<void> {
  await page.getByRole('button', { name: addLabel }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox').first().click();
  await dialog.getByRole('button', { name: '完成', exact: true }).click();
  await expect(dialog).toBeHidden();
}

/**
 * Mentee onboarding step 3 (探索職位) lists positions on the page as grouped
 * checkboxes (#1014): checks the first one.
 */
export async function checkFirstPosition(page: Page): Promise<void> {
  await page
    .getByTestId('inline-category-checklist')
    .getByRole('checkbox')
    .first()
    .click();
}

/** Minimal /tags/catalog body with one position, skill and topic, so the
 * onboarding pickers have something to choose. */
export const WIZARD_TAG_CATALOG = {
  code: '0',
  msg: 'ok',
  data: {
    language: 'zh_TW',
    catalogs: {
      position: {
        kind: 'position',
        groups: [
          {
            language: 'zh_TW',
            subject_group: 'software_dev',
            subject: '軟體開發',
            leaves: [
              {
                tag_id: 1,
                language: 'zh_TW',
                subject_group: 'frontend_engineer',
                subject: '前端工程師',
              },
            ],
          },
        ],
      },
      skill: {
        kind: 'skill',
        groups: [
          {
            language: 'zh_TW',
            subject_group: 'software_dev',
            subject: '軟體開發',
            leaves: [
              {
                tag_id: 2,
                language: 'zh_TW',
                subject_group: 'react',
                subject: 'React',
              },
            ],
          },
        ],
      },
      topic: {
        kind: 'topic',
        groups: [
          {
            language: 'zh_TW',
            subject_group: 'career',
            subject: '職涯發展',
            leaves: [
              {
                tag_id: 3,
                language: 'zh_TW',
                subject_group: 'resume',
                subject: '履歷健檢',
              },
            ],
          },
        ],
      },
      industry: {
        kind: 'industry',
        groups: [
          {
            language: 'zh_TW',
            subject_group: 'TECH',
            subject: '科技業',
            leaves: [],
          },
        ],
      },
    },
  },
};

// ─── Scroll checks for the stepper (#1003) ───────────────────────────────────

/** Card top and progress bar top minus the fixed header's bottom edge. */
export async function measureStepCard(page: Page) {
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
export async function expectCardTopBelowHeader(page: Page, step: string) {
  await expectWizardStep(page, step);
  await expect
    .poll(async () => (await measureStepCard(page)).cardGap, { timeout: 5_000 })
    .toBeGreaterThanOrEqual(0);
  // Let any remaining smooth scroll finish, then check the final position.
  await page.waitForTimeout(600);
  const m = await measureStepCard(page);
  expect(m.cardGap).toBeGreaterThanOrEqual(0);
  expect(m.progressGap).toBeGreaterThan(0);
  expect(m.progressBottom).toBeLessThan(m.viewportHeight);
  // Keyboard / screen-reader users land on the new step title.
  await expect(
    page.getByRole('heading', { level: 2, name: stepHeadingName(step) })
  ).toBeFocused();
  return m;
}

export async function scrollToBottom(page: Page) {
  await page.evaluate(() =>
    window.scrollTo({ top: document.documentElement.scrollHeight })
  );
}

/** Presses 上一步 after the same settle window as clickWizardNext. */
export async function clickWizardPrev(page: Page): Promise<void> {
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: '上一步', exact: true }).click();
}
