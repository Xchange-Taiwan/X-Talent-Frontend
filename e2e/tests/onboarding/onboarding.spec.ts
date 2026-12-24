import { expect, Page, test } from '@playwright/test';

import {
  captureEvidence,
  isEvidenceCaptureEnabled,
} from '../../helpers/evidence';
import { expectOnboardingAccountLoaded } from '../../helpers/menteeOnboarding';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';
import { captureWelcomeCardAtRestBothViewports } from '../../helpers/welcomeCard';
import {
  clickWizardNext,
  expectWizardStep,
  pickFirstCategoryOption,
} from '../../helpers/wizard';

// ─── Mock payloads ───────────────────────────────────────────────────────────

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

function makeInterestBody(subject: string) {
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

const MOCK_USER_PROFILE = {
  code: '0',
  msg: 'ok',
  data: {
    user_id: 1,
    name: 'Test User',
    avatar: '',
    onboarding: true,
    is_mentor: false,
    job_title: '',
    company: '',
    years_of_experience: 'BELOW_ONE_YEAR',
    location: 'TWN',
    language: 'zh_TW',
    interested_positions: { interests: [], language: null },
    skills: { interests: [], language: null },
    topics: { interests: [], language: null },
    industry: {
      id: 0,
      category: '',
      language: 'zh_TW',
      subject_group: '',
      subject: '',
      profession_metadata: { desc: '', icon: '' },
    },
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Mock the five option-list APIs so dropdowns and checkbox lists are populated
 * without a real backend.
 */
const MOCK_TAG_CATALOG = {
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
              {
                tag_id: 4,
                language: 'zh_TW',
                subject_group: 'backend_engineer',
                subject: '後端工程師',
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

async function setupPageMocks(page: Page): Promise<void> {
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/countries/, {
    body: MOCK_COUNTRIES,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/industries/, {
    body: MOCK_INDUSTRIES,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/tags\/catalog/, {
    body: MOCK_TAG_CATALOG,
  });

  // Three interest types share one endpoint; differentiate by query param.
  await page.route(/\/v1\/users\/zh_TW\/interests/, (route) => {
    const url = route.request().url();
    if (url.includes('INTERESTED_POSITION')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(makeInterestBody('測試職位')),
      });
    }
    if (url.includes('SKILL')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(makeInterestBody('測試技能')),
      });
    }
    if (url.includes('TOPIC')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(makeInterestBody('測試主題')),
      });
    }
    return route.continue();
  });
}

/**
 * Seed the onboarding session (SSR JWE cookie + stateful CSR /api/auth/session)
 * and option-list mocks, then navigate to `/auth/onboarding`.
 */
async function gotoOnboarding(page: Page): Promise<void> {
  await seedMockAuthSession(page, {
    id: '1',
    name: 'Test User',
    onBoarding: false,
    isMentor: false,
  });
  await setupPageMocks(page);
  await page.goto('/auth/onboarding');
  await expectOnboardingAccountLoaded(page);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test('個人資料 step with empty name → 下一步 shows inline validation error and stays (#836, #993)', async ({
  page,
}) => {
  await gotoOnboarding(page);
  await expectWizardStep(page, '個人資料');

  const nameInput = page.locator('input[name="name"]');
  await expect(nameInput).toHaveValue('Test User');
  await nameInput.fill('');
  await clickWizardNext(page);

  await expect(page.getByText('請輸入姓名')).toBeVisible();
  await expectWizardStep(page, '個人資料');
});

test('complete the 4-step Mentee onboarding → saves the picked preset avatar & two positions and redirects to /profile/card completion screen (#973, #993)', async ({
  page,
}) => {
  await gotoOnboarding(page);

  await mockApiRoute(page, /\/v1\/mentors\/[^/]+\/zh_TW\/profile/, {
    body: {
      ...MOCK_USER_PROFILE,
      data: {
        ...MOCK_USER_PROFILE.data,
        avatar: 'default_1',
        want_position: ['frontend_engineer'],
        want_skill: ['react'],
        want_topic: ['resume'],
      },
    },
  });

  let capturedOnboardingPut: Record<string, unknown> | null = null;
  await page.route(/\/v1\/mentors\/[^/]+\/profile$/, (route) => {
    if (route.request().method() === 'PUT') {
      capturedOnboardingPut = route.request().postDataJSON() as Record<
        string,
        unknown
      >;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: '0', msg: 'ok', data: null }),
      });
    }
    return route.fallback();
  });

  // Step 1: 個人資料
  await expectWizardStep(page, '個人資料');
  await page.fill('input[name="name"]', 'Test User');

  // #1015: the avatar is one 編輯頭像 button that opens the preset / upload
  // dialog. Pick 預設頭像 3, save, and the dialog closes with focus back on it.
  const avatarTrigger = page.getByTestId('onboarding-avatar-trigger');
  await avatarTrigger.click();
  const avatarDialog = page.getByRole('dialog');
  await expect(avatarDialog).toBeVisible();
  await expect(
    avatarDialog.getByRole('button', { name: '上傳照片' })
  ).toBeVisible();
  await avatarDialog.getByRole('button', { name: '預設頭像 3' }).click();
  await captureEvidence(page, 'onboarding-mentee-avatar-dialog');
  await avatarDialog.getByRole('button', { name: '儲存頭像' }).click();
  await expect(avatarDialog).toBeHidden();
  await expect(avatarTrigger).toBeFocused();

  await captureEvidence(page, 'onboarding-wizard-step1-profile');
  await clickWizardNext(page);

  // Step 2: 職涯背景 (地區 defaults to 台灣; 工作年資 is required)
  await expectWizardStep(page, '職涯背景');
  // Left-aligned title only, no 「Hi 名字」 (#1060).
  await expect(page.getByText('Hi Test User')).toHaveCount(0);
  await page.getByText('請選擇您的年資區間').click();
  await page.getByRole('option', { name: '1 年以下' }).click();
  await clickWizardNext(page);

  // Step 3: 探索職位 — several positions allowed again (#1000)
  await expectWizardStep(page, '探索職位');
  await clickWizardNext(page);
  await expect(page.getByText('請至少選擇一個職位')).toBeVisible();
  // Positions are listed on the page as grouped checkboxes (#1014).
  await expect(
    page.getByRole('button', { name: '新增職位' })
  ).not.toBeAttached();
  const positionList = page.getByTestId('inline-category-checklist');
  await positionList.getByRole('checkbox', { name: /前端工程師/ }).click();
  await positionList.getByRole('checkbox', { name: /後端工程師/ }).click();
  await captureEvidence(page, 'onboarding-wizard-step3-positions-checklist');
  // The counter sits beside the step heading (#1021).
  await expect(page.getByText('已選 2 / 10', { exact: true })).toBeVisible();
  await clickWizardNext(page);

  // Step 4: 交流偏好 — skills and topics are not tied to a position (#1000)
  await expectWizardStep(page, '交流偏好');
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await pickFirstCategoryOption(page, '新增技能');
  await pickFirstCategoryOption(page, '新增主題');

  await captureEvidence(page, 'onboarding-wizard-step4-preferences', {
    fullPage: true,
  });
  await clickWizardNext(page, '完成建立');

  await expect(page).toHaveURL('/profile/card', { timeout: 35_000 });
  await expect(
    page.getByRole('heading', { name: '學員資料建立完成' })
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('button', { name: '開始尋找導師' })
  ).toBeVisible();
  // #1004: the card opens on its back face and flips to the front after
  // ~0.5s; wait for the intro to finish so a click can't land inside it.
  await expect(page.getByTestId('mentee-welcome-flip-card')).toHaveAttribute(
    'aria-pressed',
    'false'
  );
  await expect(page.getByTestId('mentee-card-front')).toHaveAttribute(
    'aria-hidden',
    'false'
  );

  await expect(page.getByTestId('mentee-card-back')).toContainText(
    'X-Talent Mentee'
  );
  // Jack 12/03: the card footer is 「編輯資料」 (not 「點卡片翻面」).
  await expect(
    page
      .getByTestId('mentee-card-footer')
      .getByRole('button', { name: '編輯資料' })
  ).toBeVisible();
  await expect(page.getByText('點卡片翻面')).toHaveCount(0);
  // #1004 evidence: the completion page with the card at rest on its -1.5deg
  // 2D tilt (motion kept), front and back at 1280 and 390, plus a 1:1 crop
  // of the tilted name/tags. Flips the card and ends on the front face.
  await captureWelcomeCardAtRestBothViewports(
    page,
    'mentee-onboarding-completed-card',
    {
      flip: page.getByTestId('mentee-welcome-flip-card'),
      rotator: page.getByTestId('mentee-card-rotator'),
      back: page.getByTestId('mentee-card-back'),
      identity: page
        .getByTestId('mentee-card-front')
        .locator('h2')
        .locator('../..'),
    },
    isEvidenceCaptureEnabled()
  );

  // The preset picked in the dialog is what gets saved (#1015).
  expect(capturedOnboardingPut?.['avatar']).toBe('default_3');
  expect(capturedOnboardingPut?.['want_position']).toEqual([
    'frontend_engineer',
    'backend_engineer',
  ]);
  // SSR can serve the live catalog instead of the mocked one, so the first
  // skill/topic is not always the mocked 'react'/'resume': check one is saved.
  expect(capturedOnboardingPut?.['want_skill']).toHaveLength(1);
  expect(capturedOnboardingPut?.['want_topic']).toHaveLength(1);
  // No per-position mapping is kept in the browser any more (#1000).
  expect(
    await page.evaluate(() =>
      Object.keys(window.localStorage).filter((key) =>
        key.startsWith('xtalent:mentee-direction-map')
      )
    )
  ).toEqual([]);
});

test('hides dual-track role selector by default and shows the Mentee-only 4-step wizard (#970, #993)', async ({
  page,
}) => {
  await gotoOnboarding(page);

  await expect(page.getByTestId('onboarding-role-mentor')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '雙軌身分說明' })).toHaveCount(
    0
  );
  await expectWizardStep(page, '個人資料');
  await expect(
    page.getByRole('progressbar', { name: '資料建立進度' })
  ).toHaveAttribute('aria-valuemax', '4');
  await expect(page.getByRole('button', { name: '上一步' })).toHaveCount(0);
  await captureEvidence(page, 'onboarding-mentee-only-release-mode', {
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await captureEvidence(page, 'onboarding-mentee-only-release-mode-mobile', {
    fullPage: true,
  });
});

test('hides premature A-1 dual-track & L1 banner on landing page by default before #964 / #745 / #890 (#970)', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');

  await expect(
    page.getByText('成為 Mentor 或 Mentee，展開你的下一段交流。')
  ).toBeVisible();
  await expect(page.getByTestId('homepage-dual-track')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: '一個帳號，雙軌成長' })
  ).toHaveCount(0);

  await page
    .getByText('成為 Mentor 或 Mentee，展開你的下一段交流。')
    .scrollIntoViewIfNeeded();
  await captureEvidence(page, 'landing-dual-track-hidden-release-mode');
});

test('頭像預覽 URL 已含 query string 時以 &cb= 附加快取參數而非重複 ?cb= (#857)', async ({
  page,
}) => {
  const versionedAvatarUrl =
    'https://x-career-multimedia.s3.ap-northeast-1.amazonaws.com/avatars/1/cropped-avatar.png?v=1700000000';

  await seedMockAuthSession(page, {
    id: '1',
    name: 'Test User',
    onBoarding: false,
    isMentor: false,
    avatar: versionedAvatarUrl,
    avatarUpdatedAt: 1700000456,
  });
  await setupPageMocks(page);

  await page.goto('/auth/onboarding');

  const avatarImg = page.getByRole('img', { name: 'Test User 的個人頭像' });
  await expect(avatarImg).toBeVisible();

  const srcAttr = (await avatarImg.getAttribute('src')) ?? '';
  const decodedSrc = decodeURIComponent(srcAttr);
  expect(decodedSrc).toContain(
    'https://x-career-multimedia.s3.ap-northeast-1.amazonaws.com/avatars/1/cropped-avatar.png?v=1700000000&cb=1700000456'
  );
  expect(decodedSrc).not.toContain('?v=1700000000?cb=');
});

test('GET /api/tags/zh_TW/catalog same-origin proxy returns populated want_position for PR preview CORS fallback (#1336)', async ({
  request,
}) => {
  const res = await request.get('/api/tags/zh_TW/catalog');
  expect(res.status()).toBe(200);
  const body = (await res.json()) as {
    want_position?: Array<{ leaves?: Array<{ subject_group?: string }> }>;
  };
  expect(Array.isArray(body.want_position)).toBe(true);
  expect((body.want_position ?? []).length).toBeGreaterThan(0);
});
