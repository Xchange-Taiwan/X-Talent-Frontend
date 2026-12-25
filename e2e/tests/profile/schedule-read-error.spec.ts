import { expect, Page, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';

// X-Tracker #1072: a failed schedule read used to look like a mentor with no
// open slots. It has to show an error with a retry button instead.
test.use({ timezoneId: 'Asia/Taipei' });

const REAL_MENTOR_ID = '7482008160728084';
// 2026-07-17 10:00 and 2026-08-14 10:00 Asia/Taipei
const JULY_SLOT = 1784253600;
const AUGUST_SLOT = 1786672800;
const NEW_SLOT_ID = 900;

const LOAD_ERROR = '無法載入導師時段，請檢查網路連線';
const NO_SLOTS = '無可預約的時段';

function segment(id: number, dtstart: number) {
  const start = new Date(dtstart * 1000);
  return {
    id,
    user_id: Number(REAL_MENTOR_ID),
    dt_type: 'ALLOW',
    dt_year: start.getUTCFullYear(),
    dt_month: start.getUTCMonth() + 1,
    dtstart,
    dtend: dtstart + 1800,
    timezone: 'UTC',
  };
}

type MonthResponse = 'fail' | ReturnType<typeof segment>[];

/** Mocks the monthly schedule read. Change `months[n]` to change month n. */
async function mockSchedule(
  page: Page,
  months: Record<number, MonthResponse>
): Promise<void> {
  await page.route(
    new RegExp(`/v1/mentors/${REAL_MENTOR_ID}/schedule/y/\\d{4}/m/\\d{1,2}`),
    (route) => {
      const month = Number(/\/m\/(\d{1,2})/.exec(route.request().url())?.[1]);
      const response = months[month] ?? [];
      return route.fulfill(
        response === 'fail'
          ? {
              status: 500,
              contentType: 'application/json',
              body: JSON.stringify({ code: '1', msg: 'Internal server error' }),
            }
          : {
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({
                code: '0',
                msg: 'ok',
                data: { segments: response },
              }),
            }
      );
    }
  );
}

async function setupPage(page: Page, viewer: 'mentor' | 'mentee') {
  await page.clock.setFixedTime(new Date('2026-07-15T10:00:00+08:00'));
  const viewerId = viewer === 'mentor' ? REAL_MENTOR_ID : '123';
  await seedMockAuthSession(page, {
    id: viewerId,
    name: 'Test Viewer',
    isMentor: viewer === 'mentor',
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
    new RegExp(`/v1/users/${viewerId}/reservations(\\?|$)`),
    {
      body: {
        code: '0',
        msg: 'ok',
        data: { reservations: [], next_cursor: null },
      },
    }
  );
}

test.describe('導師時段讀取失敗要顯示錯誤，不能當成沒有時段 (#1072)', () => {
  test('學員看到錯誤與重試按鈕，重試成功後看到時段', async ({ page }) => {
    await setupPage(page, 'mentee');
    const months: Record<number, MonthResponse> = { 7: 'fail' };
    await mockSchedule(page, months);

    await page.goto(`/profile/${REAL_MENTOR_ID}`);

    await expect(page.getByText(LOAD_ERROR)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(NO_SLOTS)).toHaveCount(0);
    await captureEvidence(page, 'schedule-read-error', {
      locator: page.getByTestId('profile-side-column'),
    });

    months[7] = [segment(101, JULY_SLOT)];
    await page.getByRole('button', { name: '重新嘗試' }).click();

    await expect(
      page.getByRole('button', { name: '10:00 AM – 10:30 AM' })
    ).toBeVisible();
    await expect(page.getByText(LOAD_ERROR)).toHaveCount(0);
    await captureEvidence(page, 'schedule-read-recovered', {
      locator: page.getByTestId('profile-side-column'),
    });
  });

  test('導師真的沒有時段時，仍顯示「無可預約的時段」', async ({ page }) => {
    await setupPage(page, 'mentee');
    await mockSchedule(page, { 7: [] });

    await page.goto(`/profile/${REAL_MENTOR_ID}`);

    await expect(page.getByText(NO_SLOTS)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(LOAD_ERROR)).toHaveCount(0);
  });

  test('預約設定切到讀取失敗的月份時不能儲存，重試後恢復', async ({ page }) => {
    await setupPage(page, 'mentor');
    const months: Record<number, MonthResponse> = {
      7: [segment(101, JULY_SLOT)],
      8: 'fail',
    };
    await mockSchedule(page, months);

    await page.goto(`/profile/${REAL_MENTOR_ID}`);
    await page.getByRole('button', { name: '預約設定' }).click();
    const dialog = page.getByRole('dialog', { name: '設定可預約時段' });
    await expect(dialog.getByRole('button', { name: '儲存' })).toBeEnabled();

    await dialog.locator('button.rdp-button_next').click();

    await expect(dialog.getByText(LOAD_ERROR)).toBeVisible();
    await expect(dialog.getByRole('button', { name: '儲存' })).toHaveCount(0);
    await captureEvidence(page, 'schedule-dialog-read-error');

    months[8] = [segment(102, AUGUST_SLOT)];
    await dialog.getByRole('button', { name: '重新嘗試' }).click();

    await expect(dialog.getByRole('button', { name: '儲存' })).toBeEnabled();
    await expect(dialog.getByText(LOAD_ERROR)).toHaveCount(0);
  });

  test('儲存成功但重新讀取失敗時，不回報儲存失敗，重試後看到新時段', async ({
    page,
  }) => {
    await setupPage(page, 'mentor');
    const months: Record<number, MonthResponse> = {
      7: [segment(101, JULY_SLOT)],
    };
    await mockSchedule(page, months);
    let saveCount = 0;
    await page.route(
      new RegExp(`/v1/mentors/${REAL_MENTOR_ID}/schedule$`),
      (route) => {
        if (route.request().method() !== 'PUT') return route.fallback();
        saveCount += 1;
        months[7] = 'fail';
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: '0', msg: 'ok', data: null }),
        });
      }
    );

    await page.goto(`/profile/${REAL_MENTOR_ID}`);
    await page.getByTestId('day-2026-07-17').click();
    await page.getByRole('button', { name: '預約設定' }).click();
    const dialog = page.getByRole('dialog', { name: '設定可預約時段' });
    await dialog.locator('button:has(svg.lucide-plus)').click();
    const addDialog = page.getByRole('dialog', { name: '新增可預約時段' });
    const comboboxes = addDialog.getByRole('combobox');
    await comboboxes.nth(0).click();
    await page.getByRole('option', { name: '15', exact: true }).click();
    await comboboxes.nth(1).click();
    await page.getByRole('option', { name: '00', exact: true }).click();
    await addDialog.getByRole('button', { name: '30 分' }).click();
    await addDialog.getByRole('button', { name: '建立' }).click();
    await expect(dialog.getByText('15:00 – 15:30')).toBeVisible();

    await dialog.getByRole('button', { name: '儲存' }).click();

    // A failed save keeps the dialog open; this one was saved.
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText(LOAD_ERROR)).toBeVisible();
    expect(saveCount).toBe(1);

    months[7] = [
      segment(101, JULY_SLOT),
      segment(NEW_SLOT_ID, JULY_SLOT + 5 * 3600),
    ];
    await page.getByRole('button', { name: '重新嘗試' }).click();
    await expect(page.getByText('03:00 PM – 03:30 PM')).toBeVisible();
  });
});
