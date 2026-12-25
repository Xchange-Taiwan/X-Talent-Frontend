import { expect, Locator, Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';

/**
 * WCAG 2.4.11 Focus Not Obscured on the profile editor at 390px (#1007 QA):
 * the sticky chapter strip (top) and the bottom save bar must never cover the
 * control that keyboard focus lands on, and tabbing through the sticky nav /
 * save bar themselves must not make the page jump.
 */

const USER_ID = '1';
const PAGE_URL = `/profile/${USER_ID}/edit`;

function interest(subject: string) {
  return {
    code: '0',
    msg: 'ok',
    data: {
      interests: [
        {
          id: 1,
          subject_group: 'TEST_GROUP',
          subject,
          category: 'TEST',
          language: 'zh_TW',
          desc: { icon: '', desc: '' },
        },
      ],
      language: 'zh_TW',
    },
  };
}

const MENTEE_PROFILE = {
  code: '0',
  msg: 'ok',
  data: {
    user_id: Number(USER_ID),
    name: 'Test User',
    avatar: '',
    onboarding: true,
    is_mentor: false,
    job_title: '',
    company: '',
    years_of_experience: 'BELOW_ONE_YEAR',
    location: 'TWN',
    personal_statement: '',
    about: '',
    language: 'zh_TW',
    industry: {
      id: 1,
      subject_group: 'TECH',
      subject: '科技業',
      category: 'INDUSTRY',
      language: 'zh_TW',
      profession_metadata: { desc: '', icon: '' },
    },
    want_position: ['TEST_POS'],
    want_skill: ['TEST_SKILL'],
    want_topic: ['TEST_TOPIC'],
    have_skill: [],
    have_topic: [],
    expertises: { professions: [], language: 'zh_TW' },
    experiences: [],
  },
};

async function openMenteeEditor(page: Page) {
  await seedMockAuthSession(page, {
    id: USER_ID,
    name: 'Test User',
    isMentor: false,
    onBoarding: true,
  });
  await mockApiRoute(page, /\/v1\/mentors\/1\/zh_TW\/profile/, {
    body: MENTEE_PROFILE,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/countries/, {
    body: { code: '0', msg: 'ok', data: { TWN: '台灣' } },
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/industries/, {
    body: {
      code: '0',
      msg: 'ok',
      data: { professions: [MENTEE_PROFILE.data.industry] },
    },
  });
  await page.route(/\/v1\/users\/zh_TW\/interests/, (route) => {
    const url = route.request().url();
    const subject = url.includes('INTERESTED_POSITION')
      ? '測試職位'
      : url.includes('SKILL')
        ? '測試技能'
        : url.includes('TOPIC')
          ? '測試主題'
          : null;
    if (!subject) return route.continue();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(interest(subject)),
    });
  });

  await page.goto(PAGE_URL);
  await expect(page.locator('input[name="name"]')).toHaveValue('Test User', {
    timeout: 15_000,
  });
  // The sections below 交流偏好 mount after the first paint and push the page
  // ~600px taller; scrolling or tabbing before that lands on the wrong spot.
  await expect(
    page.getByRole('button', { name: '新增工作經驗' })
  ).toBeAttached();
  await expect(page.locator('input[name="links.linkedin"]')).toBeAttached();
}

/** Scrolls so `target`'s top sits at viewport y = `y` (without focusing it). */
async function placeAt(target: Locator, y: number) {
  await target.evaluate((el, top) => {
    const rect = el.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + rect.top - top);
  }, y);
}

/** Focuses the tabbable right before / after `target` without scrolling. */
async function focusNeighbour(target: Locator, offset: -1 | 1) {
  await target.evaluate((el, step) => {
    const tabbables = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#edit-profile-form button, #edit-profile-form input, #edit-profile-form textarea'
      )
    ).filter((node) => node.tabIndex >= 0 && node.offsetParent !== null);
    tabbables[tabbables.indexOf(el as HTMLElement) + step]?.focus({
      preventScroll: true,
    });
  }, offset);
}

/** The point at the centre of `target` hits `target` itself, not chrome. */
async function expectCentreHitsItself(target: Locator) {
  const hitsItself = await target.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2
    );
    return hit !== null && (el === hit || el.contains(hit));
  });
  expect(hitsItself).toBe(true);
}

test.describe('編輯頁焦點不被固定列遮住 @ 390px (#1007)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Tab 到 新增主題 時不會停在底部儲存列下面', async ({ page }) => {
    await openMenteeEditor(page);
    const saveBar = page.getByTestId('edit-save-bar');
    const addTopic = page.getByRole('button', { name: '新增主題' });
    await expect(addTopic).toBeAttached();

    // Put 新增主題 where the visible save bar covers it (780–844).
    await placeAt(addTopic, 800);
    await expect(saveBar).toHaveAttribute('data-visible', 'true');
    await focusNeighbour(addTopic, -1);
    await page.keyboard.press('Tab');

    await expect(addTopic).toBeFocused();
    await expect(addTopic).toBeInViewport({ ratio: 1 });
    await expectCentreHitsItself(addTopic);
    const [buttonBox, barBox] = await Promise.all([
      addTopic.boundingBox(),
      saveBar.boundingBox(),
    ]);
    expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(barBox!.y);
    await captureEvidence(page, 'profile-edit-focus-add-topic-390');
  });

  // #1007 review: when the Tab scroll itself pushes the page header out of
  // view, the save bar only slides in after the focus check ran (bottom
  // margin still 0), which left the focused button under the bar.
  test('Tab 的捲動讓頁首離開、儲存列才出現時，焦點仍在儲存列上方', async ({
    page,
  }) => {
    await openMenteeEditor(page);
    const saveBar = page.getByTestId('edit-save-bar');
    const addPosition = page.getByRole('button', { name: '新增職位' });
    await expect(addPosition).toBeAttached();

    // Scroll to 4px before the header leaves the view (its bottom passes
    // under the fixed site header), and size the viewport so 新增職位 is
    // cut off by 10px at the bottom edge: the Tab scroll then hides the
    // header and brings in the bar.
    const { scrollStart, viewportHeight } = await addPosition.evaluate(
      (button) => {
        const root = document.documentElement;
        const style = getComputedStyle(root);
        const siteHeaderBottom =
          (parseFloat(style.getPropertyValue('--header-height')) || 70) +
          (parseFloat(style.getPropertyValue('--banner-height')) || 0);
        const header = document.querySelector(
          '[data-testid="edit-page-header"]'
        )!;
        const headerBottom =
          header.getBoundingClientRect().bottom + window.scrollY;
        const start = Math.floor(headerBottom - siteHeaderBottom) - 4;
        const buttonBottom =
          button.getBoundingClientRect().bottom + window.scrollY;
        return {
          scrollStart: start,
          viewportHeight: Math.round(buttonBottom - start - 10),
        };
      }
    );
    await page.setViewportSize({ width: 390, height: viewportHeight });
    await page.evaluate((y) => window.scrollTo(0, y), scrollStart);
    await expect(page.getByTestId('edit-page-header')).toBeInViewport();
    await expect(saveBar).toHaveAttribute('data-visible', 'false');
    await expect(addPosition).toBeInViewport();
    await expect(addPosition).not.toBeInViewport({ ratio: 1 });

    await focusNeighbour(addPosition, -1);
    await page.keyboard.press('Tab');

    await expect(addPosition).toBeFocused();
    await expect(saveBar).toHaveAttribute('data-visible', 'true');
    await expect(async () => {
      const [box, bar] = await Promise.all([
        addPosition.boundingBox(),
        saveBar.boundingBox(),
      ]);
      expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y);
    }).toPass({ timeout: 5_000 });
    await expectCentreHitsItself(addPosition);
    await captureEvidence(page, 'profile-edit-focus-header-leaves-390');
  });

  test('Tab 到底部 textarea（部分在儲存列下）也會整個露出', async ({
    page,
  }) => {
    await openMenteeEditor(page);
    const saveBar = page.getByTestId('edit-save-bar');
    const addWork = page.getByRole('button', { name: '新增工作經驗' });
    await addWork.click();
    const description = page.getByLabel('描述');
    await expect(description).toBeAttached();

    await placeAt(description, 800);
    await expect(saveBar).toHaveAttribute('data-visible', 'true');
    await focusNeighbour(description, -1);
    await page.keyboard.press('Tab');

    await expect(description).toBeFocused();
    await expect(async () => {
      const [box, bar] = await Promise.all([
        description.boundingBox(),
        saveBar.boundingBox(),
      ]);
      expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y);
    }).toPass({ timeout: 5_000 });
    await expectCentreHitsItself(description);
  });

  test('Shift+Tab 回到上方時不會停在章節列下面', async ({ page }) => {
    await openMenteeEditor(page);
    const nav = page.getByTestId('profile-edit-chapter-nav');
    const addTopic = page.getByRole('button', { name: '新增主題' });
    await expect(addTopic).toBeAttached();

    // Under the sticky chapter strip (it ends ~150–165px from the top).
    await placeAt(addTopic, 100);
    await focusNeighbour(addTopic, 1);
    await page.keyboard.press('Shift+Tab');

    await expect(addTopic).toBeFocused();
    await expect(async () => {
      const [box, navBox] = await Promise.all([
        addTopic.boundingBox(),
        nav.boundingBox(),
      ]);
      expect(box!.y).toBeGreaterThanOrEqual(navBox!.y + navBox!.height);
    }).toPass({ timeout: 5_000 });
    await expectCentreHitsItself(addTopic);
  });

  test('在固定的章節列與儲存列內按 Tab 不會讓頁面跳動', async ({ page }) => {
    await openMenteeEditor(page);
    const saveBar = page.getByTestId('edit-save-bar');
    await placeAt(page.getByRole('button', { name: '新增主題' }), 500);
    await expect(saveBar).toHaveAttribute('data-visible', 'true');
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));

    // Let the bar finish sliding in (200ms) before measuring.
    await expect(saveBar.getByRole('button', { name: '取消' })).toBeInViewport({
      ratio: 1,
    });
    await saveBar.getByRole('button', { name: '取消' }).focus();
    const before = await scrollY();
    await page.keyboard.press('Tab');
    await expect(
      saveBar.getByRole('button', { name: '儲存變更' })
    ).toBeFocused();
    expect(await scrollY()).toBe(before);

    const nav = page.getByTestId('profile-edit-chapter-nav');
    await nav.getByRole('button', { name: '交流偏好' }).focus();
    const navBefore = await scrollY();
    await page.keyboard.press('Shift+Tab');
    await expect(nav.getByRole('button', { name: '關於我' })).toBeFocused();
    expect(await scrollY()).toBe(navBefore);
  });
});
