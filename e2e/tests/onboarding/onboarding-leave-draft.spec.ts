import { expect, type Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { gotoMenteeOnboarding } from '../../helpers/menteeOnboarding';
import { clickWizardNext, expectWizardStep } from '../../helpers/wizard';

/**
 * #1022: leaving the mentee onboarding through the header asks 離開資料建立,
 * and what was filled is kept in localStorage (per logged-in user) so
 * 繼續上次填寫 brings the fields and the step back. Mocked
 * `chromium-onboarding` project: no backend needed.
 */

const DRAFT_KEY = 'xtalent:onboarding-draft:v1:1:mentee';
const TYPED_NAME = '草稿測試員';

/** The header link the test clicks to leave the page. */
function headerFindMentorLink(page: Page) {
  return page.getByRole('banner').getByRole('link', { name: '尋找導師' });
}

/** Step 1 → step 2 with a changed name and the 年資 picked. */
async function fillStepOneAndGoToStepTwo(page: Page): Promise<void> {
  await page.locator('input[name="name"]').fill(TYPED_NAME);
  await clickWizardNext(page);
  await expectWizardStep(page, '職涯背景');
  await page.getByText('請選擇您的年資區間').click();
  await page.getByRole('option', { name: '1 年以下' }).click();
}

/** The draft is written after a short debounce: wait until it holds step 2. */
async function expectDraftSavedOnStepTwo(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate((key) => {
          const raw = window.localStorage.getItem(key);
          if (!raw) return null;
          const draft = JSON.parse(raw) as {
            step: number;
            values: { name?: string; years_of_experience?: string };
          };
          return {
            step: draft.step,
            name: draft.values.name,
            years: draft.values.years_of_experience,
          };
        }, DRAFT_KEY),
      { timeout: 10_000 }
    )
    .toEqual({ step: 1, name: TYPED_NAME, years: 'BELOW_ONE_YEAR' });
}

test.describe('Mentee onboarding: 離開資料建立 and draft (#1022)', () => {
  test('header link → dialog; Esc and 繼續填寫 stay, 離開 follows the link; coming back offers 繼續上次填寫 and restores fields and step', async ({
    page,
  }) => {
    await gotoMenteeOnboarding(page);
    await fillStepOneAndGoToStepTwo(page);
    await expectDraftSavedOnStepTwo(page);

    const link = headerFindMentorLink(page);
    await expect(link).toBeVisible();
    const href = await link.getAttribute('href');
    expect(href).toBeTruthy();

    const dialog = page.getByRole('dialog', { name: '離開資料建立' });

    // Esc stays on the page and the wizard step.
    await link.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('已填寫的資料會保留');
    await captureEvidence(page, 'onboarding-leave-dialog-open');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/auth\/onboarding$/);
    await expectWizardStep(page, '職涯背景');

    // 繼續填寫 stays too.
    await link.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '繼續填寫' }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/auth\/onboarding$/);
    await expectWizardStep(page, '職涯背景');

    // 離開 goes where the link points.
    await link.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '離開', exact: true }).click();
    await expect(page).toHaveURL(
      new RegExp(`${(href as string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      { timeout: 20_000 }
    );
    await expect(page).not.toHaveURL(/\/auth\/onboarding$/);

    // Back on the onboarding: step 1 offers the saved draft.
    await page.goto('/auth/onboarding');
    await expectWizardStep(page, '個人資料');
    await expect(page.locator('input[name="name"]')).not.toHaveValue(
      TYPED_NAME
    );
    const resume = page.getByRole('button', { name: '繼續上次填寫' });
    await expect(resume).toBeVisible();
    // Prototype: the link sits right under the input (text 1 to 4px below).
    const nameBox = await page.locator('input[name="name"]').boundingBox();
    const resumeBox = await resume.boundingBox();
    expect(nameBox).not.toBeNull();
    expect(resumeBox).not.toBeNull();
    const gap = resumeBox!.y - (nameBox!.y + nameBox!.height);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(4);
    await captureEvidence(page, 'onboarding-leave-draft-resume-link');

    await resume.click();
    await expectWizardStep(page, '職涯背景');
    // The picked 年資 is shown by the select (its native option repeats it).
    await expect(page.getByText('1 年以下').first()).toBeVisible();
    await expect(resume).toBeHidden();

    await page.getByRole('button', { name: '上一步', exact: true }).click();
    await expectWizardStep(page, '個人資料');
    await expect(page.locator('input[name="name"]')).toHaveValue(TYPED_NAME);
  });

  test('the draft is stored under the logged-in user id only', async ({
    page,
  }) => {
    await gotoMenteeOnboarding(page);
    await fillStepOneAndGoToStepTwo(page);
    await expectDraftSavedOnStepTwo(page);

    const keys = await page.evaluate(() =>
      Object.keys(window.localStorage).filter((key) =>
        key.startsWith('xtalent:onboarding-draft:')
      )
    );
    expect(keys).toEqual([DRAFT_KEY]);
  });

  test('390x844: the dialog fits the screen and both buttons are visible', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoMenteeOnboarding(page);
    await fillStepOneAndGoToStepTwo(page);

    // On a phone the header links live behind the menu; use the logo link.
    const logo = page.getByRole('banner').getByRole('link').first();
    await expect(logo).toBeVisible();
    await logo.click();

    const dialog = page.getByRole('dialog', { name: '離開資料建立' });
    await expect(dialog).toBeVisible();
    // Let the open animation finish before measuring.
    await page.waitForTimeout(400);

    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);

    for (const name of ['繼續填寫', '離開']) {
      const button = dialog.getByRole('button', { name, exact: true });
      await expect(button).toBeVisible();
      const buttonBox = await button.boundingBox();
      expect(buttonBox, `${name} box`).not.toBeNull();
      expect(buttonBox!.x).toBeGreaterThanOrEqual(0);
      expect(buttonBox!.x + buttonBox!.width).toBeLessThanOrEqual(390);
      expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(844);
    }
    await captureEvidence(page, 'onboarding-leave-dialog-390');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
