import { expect, type Page, type Route, test } from '@playwright/test';

import { captureEvidence } from '../../helpers/evidence';
import { mockApiRoute } from '../../helpers/route';
import {
  clearMockAuthSession,
  seedMockAuthSession,
} from '../../helpers/session';
import {
  checkFirstPosition,
  clickWizardNext,
  expectWizardStep,
  pickFirstCategoryOption,
  WIZARD_TAG_CATALOG,
} from '../../helpers/wizard';

test.use({ timezoneId: 'Asia/Taipei' });

const TARGET_MENTOR_ID = 7482008160728084;
const TARGET_MENTOR_ID_STR = String(TARGET_MENTOR_ID);
const SECOND_MENTOR_ID = 102;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function fulfillCorsOptions(route: Route) {
  return route.fulfill({
    status: 204,
    headers: CORS_HEADERS,
  });
}

function fulfillJsonWithCors(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify(body),
  });
}

function makePoolMentor(
  id: number,
  overrides: Partial<{
    name: string;
    job_title: string;
    company: string;
    about: string;
    have_topic: string[];
    have_skill: string[];
  }> = {}
) {
  return {
    user_id: id,
    name: overrides.name ?? 'Zahra Mirzakhani',
    avatar: '',
    job_title: overrides.job_title ?? 'Senior UX Designer',
    company: overrides.company ?? 'CreativeUX Design Studio',
    years_of_experience: 'FIVE_TO_TEN',
    location: 'TWN',
    linkedin_profile: '',
    interested_positions: [],
    skills: [],
    topics: [],
    want_position: [],
    want_skill: [],
    want_topic: [],
    have_skill: overrides.have_skill ?? ['產品設計', '設計系統'],
    have_topic: overrides.have_topic ?? ['作品集健檢', '職涯規劃'],
    industry: 'DESIGN',
    language: 'zh_TW',
    personal_statement: '歡迎帶著作品集或職涯問題來交流。',
    about:
      overrides.about ??
      '累積超過七年的數位產品設計經驗，陪伴設計師梳理作品集架構與職涯方向。',
    seniority_level: 'SENIOR',
    expertises: [],
    experiences: [],
    stats: {
      completed_meeting_count: 24,
      rating_count: 10,
      rating_average: 9.6,
    },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-11-01T00:00:00Z',
  };
}

function makeMentorProfileResponse(userId: number, isMentor = true) {
  return {
    code: '0',
    msg: 'ok',
    data: {
      user_id: userId,
      name: 'Zahra Mirzakhani',
      avatar: '',
      onboarding: true,
      is_mentor: isMentor,
      job_title: 'Senior UX Designer',
      company: 'CreativeUX Design Studio',
      years_of_experience: 'FIVE_TO_TEN',
      location: 'TWN',
      personal_statement: '歡迎帶著作品集或職涯問題來交流。',
      about:
        '你好，我是 Zahra，累積超過七年的數位產品設計經驗，專注於使用者研究與跨產品設計系統。',
      language: 'zh_TW',
      stats: isMentor
        ? {
            completed_meeting_count: 24,
            rating_count: 10,
            rating_average: 9.6,
          }
        : null,
      industry: {
        id: 1,
        subject_group: 'DESIGN',
        subject: '設計及創意相關業',
        category: 'INDUSTRY',
        language: 'zh_TW',
      },
      want_position: [],
      want_skill: [],
      want_topic: [],
      have_skill: ['產品設計', '設計系統'],
      have_topic: ['作品集健檢', '職涯規劃'],
      experiences: [],
    },
  };
}

async function setupCommonSupportRoutes(page: Page) {
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/countries/, {
    body: { code: '0', msg: 'ok', data: { TWN: '台灣' } },
  });

  await mockApiRoute(page, /\/v1\/users\/zh_TW\/industries/, {
    body: {
      code: '0',
      msg: 'ok',
      data: {
        professions: [
          {
            id: 1,
            subject_group: 'DESIGN',
            subject: '設計業',
            category: 'INDUSTRY',
            language: 'zh_TW',
            profession_metadata: { desc: '', icon: '' },
          },
        ],
      },
    },
  });

  await mockApiRoute(page, /\/v1\/users\/zh_TW\/interests/, {
    body: {
      code: '0',
      msg: 'ok',
      data: {
        interests: [
          {
            id: 1,
            subject_group: 'TEST_GROUP',
            subject: '產品設計',
            category: 'TEST',
            language: 'zh_TW',
            desc: { icon: '', desc: '' },
          },
        ],
        language: 'zh_TW',
      },
    },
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
    /\/v1\/(?:users\/[^/]+\/)?notifications\/unread-count/,
    {
      body: { code: '0', msg: 'ok', data: { unread_count: 0 } },
    }
  );

  await mockApiRoute(page, /\/v1\/notifications(\?|$)/, {
    body: {
      code: '0',
      msg: 'ok',
      data: { notifications: [], next_cursor: null },
    },
  });

  await mockApiRoute(
    page,
    /\/v1\/users\/[^/]+\/reservations\/pending-feedback$/,
    {
      body: { code: '0', msg: 'ok', data: { reservations: [] } },
    }
  );

  await mockApiRoute(
    page,
    new RegExp(`/v1/(?:mentors|users)/${TARGET_MENTOR_ID_STR}/zh_TW/profile`),
    {
      body: makeMentorProfileResponse(TARGET_MENTOR_ID, true),
    }
  );

  await mockApiRoute(
    page,
    new RegExp(
      String.raw`/v1/mentors/${TARGET_MENTOR_ID_STR}/schedule/y/\d+/m/\d+`
    ),
    {
      body: { code: '0', msg: 'ok', data: { segments: [], dtstart: [] } },
    }
  );

  await mockApiRoute(
    page,
    new RegExp(String.raw`/v1/mentors/${TARGET_MENTOR_ID_STR}/feedback(\?|$)`),
    {
      body: {
        code: '0',
        msg: 'ok',
        data: {
          feedbacks: [],
          items: [],
          total_rating_count: 10,
          rating_average: 9.6,
          completed_meeting_count: 24,
          page: 1,
          page_size: 10,
        },
      },
    }
  );

  await mockApiRoute(page, /\/v1\/reservations(\?|$)/, {
    body: {
      code: '0',
      msg: 'ok',
      data: { reservations: [], next_cursor: null },
    },
  });

  await mockApiRoute(page, /\/v1\/mentors(\?|$)/, {
    body: {
      code: '0',
      msg: 'ok',
      data: {
        mentors: [
          makePoolMentor(TARGET_MENTOR_ID, { name: 'Zahra Mirzakhani' }),
          makePoolMentor(SECOND_MENTOR_ID, {
            name: '陳宥廷 Austin',
            job_title: 'Senior Product Manager',
            company: 'Google',
          }),
        ],
        next_id: 0,
        next_cursor: null,
      },
    },
  });
}

test.describe('收藏登入攔截與狀態同步 (#756)', () => {
  test('未登入於 Mentor Pool 點擊書籤導向登入頁，登入後統一導向 /profile/:id 自動完成收藏並跨頁同步狀態', async ({
    page,
  }) => {
    const favoritedSet = new Set<number>();
    let putCount = 0;
    let deleteCount = 0;

    await clearMockAuthSession(page);
    await setupCommonSupportRoutes(page);

    await page.route(/\/api\/auth\/callback\/credentials/, async (route) => {
      await seedMockAuthSession(page, {
        id: '9001',
        name: 'Mentee Viewer',
        onBoarding: true,
        isMentor: false,
        token: 'mock-auth-token',
      });
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ url: 'http://localhost:3000' }),
      });
    });

    await page.route(/\/v1\/users\/9001\/favorite-mentors(\?|$)/, (route) => {
      if (route.request().method() === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      const mentors = Array.from(favoritedSet).map((id) =>
        makePoolMentor(id, {
          name: id === TARGET_MENTOR_ID ? 'Zahra Mirzakhani' : '陳宥廷 Austin',
        })
      );
      return fulfillJsonWithCors(route, 200, {
        code: '0',
        msg: 'ok',
        data: mentors,
      });
    });

    await page.route(/\/v1\/users\/9001\/favorite-mentors\/\d+$/, (route) => {
      const method = route.request().method();
      if (method === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      const match = route
        .request()
        .url()
        .match(/\/v1\/users\/9001\/favorite-mentors\/(\d+)$/);
      const mentorId = Number(match?.[1] ?? 0);

      if (method === 'PUT') {
        putCount += 1;
        favoritedSet.add(mentorId);
        return fulfillJsonWithCors(route, 200, {
          code: '0',
          msg: 'ok',
          data: null,
        });
      }

      if (method === 'DELETE') {
        deleteCount += 1;
        favoritedSet.delete(mentorId);
        return fulfillJsonWithCors(route, 200, {
          code: '0',
          msg: 'ok',
          data: null,
        });
      }

      return route.continue();
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/mentor-pool?q=design');

    // 1. 未登入訪客點擊 Mentor Pool 卡片書籤 -> 寫入 pendingFavorite 並導向登入頁
    const firstCard = page.locator('article').first();
    await expect(firstCard).toBeVisible();
    const guestBookmarkBtn = firstCard.getByRole('button', {
      name: '收藏 Zahra Mirzakhani',
    });
    await expect(guestBookmarkBtn).toBeVisible();
    await captureEvidence(page, 'favorite-mentor-pool-guest-card');
    await guestBookmarkBtn.click();

    await expect(page).toHaveURL(
      new RegExp(
        String.raw`/auth/signin\?callbackUrl=${encodeURIComponent(`/profile/${TARGET_MENTOR_ID_STR}`)}`
      )
    );
    expect(putCount).toBe(0);

    // 2. 完成登入 -> 自動導向 /profile/:id 並自動呼叫 PUT 完成收藏
    const putPromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .includes(
            `/v1/users/9001/favorite-mentors/${TARGET_MENTOR_ID_STR}`
          ) && res.request().method() === 'PUT'
    );

    await page.fill('input[name="email"]', 'mentee@example.com');
    await page.fill('input[name="password"]', 'Password1234');
    await page.click('button[type="submit"]');

    await putPromise;
    await expect(page).toHaveURL(
      new RegExp(`/profile/${TARGET_MENTOR_ID_STR}$`)
    );

    const profileBookmarkBtn = page.locator(
      'button[data-testid="mentor-bookmark-button"]'
    );
    await expect(profileBookmarkBtn).toBeVisible();
    await expect(profileBookmarkBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(profileBookmarkBtn).toHaveAttribute(
      'aria-label',
      /^取消收藏\s+.+/
    );
    await expect(profileBookmarkBtn.locator('svg')).toHaveClass(/fill-current/);
    // #1006: the profile header (outline) bookmark uses brand-700 on the
    // selected surface / border once saved.
    await expect(profileBookmarkBtn.locator('svg')).toHaveClass(
      /text-brand-700/
    );
    await expect(profileBookmarkBtn).toHaveClass(/bg-selected-surface/);
    await expect(profileBookmarkBtn).toHaveClass(/border-selected-border/);
    expect(putCount).toBe(1);
    // #1061: 登入後自動完成的收藏也跳一次成功提示
    await expect(page.getByText('已收藏導師', { exact: true })).toBeVisible();

    await captureEvidence(page, 'favorite-login-redirect-success');

    // 3. 返回 Mentor Pool 驗證狀態一致同步為已收藏，且取消收藏後同步反映
    await page.goto('/mentor-pool?q=design');
    const syncedCardBtn = page
      .locator('article')
      .first()
      .getByRole('button', { name: '取消收藏 Zahra Mirzakhani' });
    await expect(syncedCardBtn).toBeVisible();
    await expect(syncedCardBtn).toHaveAttribute('aria-pressed', 'true');
    await captureEvidence(page, 'favorite-mentor-pool-synced-card');

    const deletePromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .includes(
            `/v1/users/9001/favorite-mentors/${TARGET_MENTOR_ID_STR}`
          ) && res.request().method() === 'DELETE'
    );
    await syncedCardBtn.click();
    await deletePromise;
    expect(deleteCount).toBe(1);
    await expect(
      page
        .locator('article')
        .first()
        .getByRole('button', { name: '收藏 Zahra Mirzakhani' })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('未登入點擊自己導師個人頁書籤，登入後導向 /profile/:id 不呼叫收藏 API 並顯示「無法收藏自己」Toast', async ({
    page,
  }) => {
    let putCount = 0;

    await clearMockAuthSession(page);
    await setupCommonSupportRoutes(page);

    await page.route(/\/api\/auth\/callback\/credentials/, async (route) => {
      await seedMockAuthSession(page, {
        id: TARGET_MENTOR_ID_STR,
        name: 'Zahra Mirzakhani',
        onBoarding: true,
        isMentor: true,
        jobTitle: 'Senior UX Designer',
        company: 'CreativeUX Design Studio',
        token: 'mock-mentor-self-token',
      });
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ url: 'http://localhost:3000' }),
      });
    });

    await page.route(/\/v1\/users\/[^/]+\/favorite-mentors(\?|$)/, (route) => {
      if (route.request().method() === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      return fulfillJsonWithCors(route, 200, {
        code: '0',
        msg: 'ok',
        data: [],
      });
    });

    await page.route(/\/v1\/users\/[^/]+\/favorite-mentors\/\d+$/, (route) => {
      if (route.request().method() === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      if (route.request().method() === 'PUT') {
        putCount += 1;
      }
      return fulfillJsonWithCors(route, 200, {
        code: '0',
        msg: 'ok',
        data: null,
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const res = await page.goto(`/profile/${TARGET_MENTOR_ID_STR}`);
      const isNotFoundHeadingVisible = await page
        .getByRole('heading', { name: '404', exact: true })
        .isVisible()
        .catch(() => false);
      if ((!res || res.status() < 400) && !isNotFoundHeadingVisible) {
        break;
      }
      await page.waitForTimeout(500);
    }

    const guestProfileBookmarkBtn = page.locator(
      'button[data-testid="mentor-bookmark-button"]'
    );
    await expect(guestProfileBookmarkBtn).toBeVisible();
    await guestProfileBookmarkBtn.click();

    await expect(page).toHaveURL(
      new RegExp(
        String.raw`/auth/signin\?callbackUrl=${encodeURIComponent(`/profile/${TARGET_MENTOR_ID_STR}`)}`
      )
    );

    await page.fill('input[name="email"]', 'zahra@example.com');
    await page.fill('input[name="password"]', 'Password1234');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(
      new RegExp(`/profile/${TARGET_MENTOR_ID_STR}$`)
    );
    await expect(
      page.getByRole('button', { name: '編輯個人資訊' })
    ).toBeVisible();
    await expect(
      page.locator('button[data-testid="mentor-bookmark-button"]')
    ).toHaveCount(0);

    const selfBlockedToast = page.getByText('無法收藏自己', { exact: true });
    await expect(selfBlockedToast).toBeVisible();
    expect(putCount).toBe(0);

    await captureEvidence(page, 'favorite-self-blocked-toast');
  });

  test('新註冊帳號點擊書籤後完成 4 步驟 Onboarding，導回原導師個人頁 /profile/:id 並自動完成收藏', async ({
    page,
  }) => {
    const favoritedSet = new Set<number>();
    let putCount = 0;

    await clearMockAuthSession(page);
    await setupCommonSupportRoutes(page);
    // The 4-step onboarding needs at least one position / skill / topic.
    await mockApiRoute(page, /\/v1\/users\/zh_TW\/tags\/catalog/, {
      body: WIZARD_TAG_CATALOG,
    });

    await page.route(/\/v1\/mentors\/9002\/profile$/, async (route) => {
      if (route.request().method() === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      await seedMockAuthSession(page, {
        id: '9002',
        name: 'New Mentee',
        onBoarding: true,
        isMentor: false,
        token: 'mock-new-mentee-token',
      });
      return fulfillJsonWithCors(route, 200, {
        code: '0',
        msg: 'ok',
        data: null,
      });
    });

    await page.route(/\/api\/auth\/callback\/credentials/, async (route) => {
      await seedMockAuthSession(page, {
        id: '9002',
        name: 'New Mentee',
        onBoarding: false,
        isMentor: false,
        token: 'mock-new-mentee-token',
      });
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ url: 'http://localhost:3000' }),
      });
    });

    await page.route(/\/v1\/users\/9002\/favorite-mentors(\?|$)/, (route) => {
      if (route.request().method() === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      const mentors = Array.from(favoritedSet).map((id) =>
        makePoolMentor(id, { name: 'Zahra Mirzakhani' })
      );
      return fulfillJsonWithCors(route, 200, {
        code: '0',
        msg: 'ok',
        data: mentors,
      });
    });

    await page.route(/\/v1\/users\/9002\/favorite-mentors\/\d+$/, (route) => {
      const method = route.request().method();
      if (method === 'OPTIONS') {
        return fulfillCorsOptions(route);
      }
      const match = route
        .request()
        .url()
        .match(/\/v1\/users\/9002\/favorite-mentors\/(\d+)$/);
      const mentorId = Number(match?.[1] ?? 0);

      if (method === 'PUT') {
        putCount += 1;
        favoritedSet.add(mentorId);
        return fulfillJsonWithCors(route, 200, {
          code: '0',
          msg: 'ok',
          data: null,
        });
      }
      return route.continue();
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/mentor-pool?q=design');

    // 1. 訪客點擊收藏書籤 -> 導向登入頁並保存收藏意圖
    await page
      .locator('article')
      .first()
      .getByRole('button', { name: '收藏 Zahra Mirzakhani' })
      .click();

    await expect(page).toHaveURL(
      new RegExp(
        String.raw`/auth/signin\?callbackUrl=${encodeURIComponent(`/profile/${TARGET_MENTOR_ID_STR}`)}`
      )
    );

    // 2. 新註冊帳號首次登入（onBoarding: false）-> 導向 /auth/onboarding 且不提前清掉 pendingFavorite
    await page.fill('input[name="email"]', 'new-mentee@example.com');
    await page.fill('input[name="password"]', 'Password1234');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/auth\/onboarding$/, { timeout: 10_000 });
    expect(putCount).toBe(0);

    // 3. 依序完成 4 步驟新手引導 (#993)
    await expectWizardStep(page, '個人資料');
    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toHaveValue('New Mentee');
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

    const putPromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .includes(
            `/v1/users/9002/favorite-mentors/${TARGET_MENTOR_ID_STR}`
          ) && res.request().method() === 'PUT'
    );
    await clickWizardNext(page, '完成建立');

    // 4. Onboarding 完成後自動導回原導師個人頁 /profile/:id 並完成收藏
    await putPromise;
    await expect(page).toHaveURL(
      new RegExp(`/profile/${TARGET_MENTOR_ID_STR}$`),
      { timeout: 15_000 }
    );

    const profileBookmarkBtn = page.locator(
      'button[data-testid="mentor-bookmark-button"]'
    );
    await expect(profileBookmarkBtn).toBeVisible();
    await expect(profileBookmarkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(putCount).toBe(1);

    await captureEvidence(page, 'favorite-onboarding-redirect-success');
  });
});
