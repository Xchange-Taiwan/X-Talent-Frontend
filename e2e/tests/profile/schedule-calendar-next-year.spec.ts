import { expect, Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';

// X-Tracker #1026: in December the booking calendar used to stop at the end
// of the current year (react-day-picker's default endMonth), so mentors could
// not open next year's slots and mentees could not book them.
test.use({ timezoneId: 'Asia/Taipei' });

const REAL_MENTOR_ID = '7482008160728084';
// 2027-01-15 15:00:00 Asia/Taipei
const JAN_15_2027_1500 = 1799996400;

async function setupMentorPage(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00+08:00'));
  await seedMockAuthSession(page, {
    id: REAL_MENTOR_ID,
    name: 'Test Mentor',
    isMentor: true,
    onBoarding: true,
    jobTitle: 'Software Engineer',
    company: 'Own Company',
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/tags\/catalog/, {
    body: {
      code: '0',
      msg: 'ok',
      data: {
        catalogs: {
          skill: { groups: [] },
          topic: { groups: [] },
          position: { groups: [] },
          industry: { groups: [] },
        },
      },
    },
  });
  await mockApiRoute(
    page,
    new RegExp(`/v1/users/${REAL_MENTOR_ID}/reservations(\\?|$)`),
    {
      body: {
        code: '0',
        msg: 'ok',
        data: { reservations: [], next_cursor: null },
      },
    }
  );
  await mockApiRoute(
    page,
    new RegExp(`/v1/mentors/${REAL_MENTOR_ID}/schedule/y/\\d{4}/m/\\d{1,2}`),
    { body: { code: '0', msg: 'ok', data: { segments: [] } } }
  );
}

test.describe('預約月曆可以跨年到明年 (#1026)', () => {
  test('12 月時，導師可以切到明年 1 月新增時段並儲存', async ({ page }) => {
    await setupMentorPage(page);

    let savedBody: { timeslots: { dtstart: number }[] } | null = null;
    await page.route(
      new RegExp(`/v1/mentors/${REAL_MENTOR_ID}/schedule`),
      async (route) => {
        if (route.request().method() === 'PUT') {
          savedBody = await route.request().postDataJSON();
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ code: '0', msg: 'ok', data: null }),
          });
        }
        return route.fallback();
      }
    );

    await page.goto(`/profile/${REAL_MENTOR_ID}`);
    await page.getByRole('button', { name: '預約設定' }).click();

    const scheduleDialog = page.getByRole('dialog', { name: '設定可預約時段' });
    await expect(scheduleDialog).toBeVisible();

    const next = scheduleDialog.locator('button.rdp-button_next');
    await expect(next).not.toHaveAttribute('aria-disabled', 'true');
    await next.click();

    const jan15 = scheduleDialog.getByTestId('day-2027-01-15');
    await expect(jan15).toBeVisible();
    await jan15.click();

    await scheduleDialog.locator('button:has(svg.lucide-plus)').click();
    const addDialog = page.getByRole('dialog', { name: '新增可預約時段' });
    await expect(addDialog).toBeVisible();
    const comboboxes = addDialog.getByRole('combobox');
    await comboboxes.nth(0).click();
    await page.getByRole('option', { name: '15', exact: true }).click();
    await comboboxes.nth(1).click();
    await page.getByRole('option', { name: '00', exact: true }).click();
    await addDialog.getByRole('button', { name: '30 分' }).click();
    await addDialog.getByRole('button', { name: '建立' }).click();
    await expect(addDialog).not.toBeVisible();

    await expect(scheduleDialog.getByText('15:00 – 15:30')).toBeVisible();
    await captureEvidence(page, 'schedule-dialog-next-year-slot');

    await scheduleDialog.getByRole('button', { name: '儲存' }).click();
    await expect(scheduleDialog).not.toBeVisible({ timeout: 15_000 });

    expect(savedBody).not.toBeNull();
    expect(savedBody!.timeslots).toHaveLength(1);
    expect(savedBody!.timeslots[0].dtstart).toBe(JAN_15_2027_1500);
  });

  test('個人頁月曆最遠到 12 個月後，再往後的按鈕停用', async ({ page }) => {
    await setupMentorPage(page);
    await page.goto(`/profile/${REAL_MENTOR_ID}`);

    const calendar = page.getByRole('grid', { name: 'December 2026' });
    await expect(calendar).toBeVisible({ timeout: 20_000 });

    const next = page.locator('main button.rdp-button_next').first();
    for (let i = 0; i < 12; i++) {
      await expect(next).not.toHaveAttribute('aria-disabled', 'true');
      await next.click();
    }

    await expect(
      page.getByRole('grid', { name: 'December 2027' })
    ).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await captureEvidence(page, 'profile-calendar-last-month');
  });
});
