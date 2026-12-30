import { expect, Locator, Page, test } from '@playwright/test';

import {
  captureEvidence,
  isEvidenceCaptureEnabled,
} from '../../helpers/evidence';
import { measureOnboardingLayout } from '../../helpers/onboardingLayout';
import { clickEditCancel, clickEditSave } from '../../helpers/profileEdit';
import { mockApiRoute } from '../../helpers/route';
import { seedMockAuthSession } from '../../helpers/session';
import {
  captureWelcomeCardAtRestBothViewports,
  expectCardAtRest,
} from '../../helpers/welcomeCard';
import {
  clickWizardPrev,
  expectCardTopBelowHeader,
  scrollToBottom,
} from '../../helpers/wizard';

// Use a synthetic user ID that does not exist on the dev backend so SSR
// fetchUserByIdServer(/profile/card) returns null and falls back to the
// browser-level mockApiRoute handler.
const USER_ID = '999999';
const S3_BUCKET_URL =
  'https://x-career-multimedia.s3.ap-northeast-1.amazonaws.com';
const S3_OBJECT_KEY = `avatars/${USER_ID}/cropped-avatar.png`;

// Valid 1x1 opaque blue PNG (68 bytes) so FileReader + HTMLImageElement.onload
// inside react-avatar-editor succeeds and paints non-transparent pixels.
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==',
  'base64'
);

interface MakeProfileOptions {
  name?: string;
  isMentor?: boolean;
  avatar?: string;
  about?: string;
  includeMentorFields?: boolean;
  wantPosition?: string[];
  wantSkill?: string[];
  wantTopic?: string[];
  location?: string;
  yearsOfExperience?: string;
}

function makeProfile({
  name = 'Test Mentee',
  isMentor = false,
  avatar = '',
  about = '',
  includeMentorFields = false,
  wantPosition = ['TEST_POS'],
  wantSkill = ['TEST_SKILL'],
  wantTopic = ['TEST_TOPIC'],
  location = 'TWN',
  yearsOfExperience = 'ONE_TO_THREE_YEARS',
}: MakeProfileOptions = {}) {
  const withMentorData = isMentor || includeMentorFields;
  return {
    code: '0',
    msg: 'ok',
    data: {
      user_id: Number(USER_ID),
      name,
      avatar,
      onboarding: true,
      is_mentor: isMentor,
      job_title: 'Frontend Engineer',
      company: 'XChange',
      years_of_experience: yearsOfExperience,
      location,
      personal_statement: '熱愛前端開發與職涯交流',
      about,
      language: 'zh_TW',
      industry: {
        id: 1,
        subject_group: 'TECH',
        subject: '科技業',
        category: 'INDUSTRY',
        language: 'zh_TW',
        profession_metadata: { desc: '', icon: '' },
      },
      want_position: wantPosition,
      want_skill: wantSkill,
      want_topic: wantTopic,
      have_skill: withMentorData ? ['TEST_SKILL'] : [],
      have_topic: withMentorData ? ['TEST_TOPIC'] : [],
      expertises: {
        professions: withMentorData
          ? [
              {
                id: 1,
                subject_group: 'DATA',
                subject: '資料分析',
                category: 'EXPERTISE',
                language: 'zh_TW',
                profession_metadata: { desc: '', icon: '' },
              },
            ]
          : [],
        language: 'zh_TW',
      },
      experiences: withMentorData
        ? [
            {
              id: 1,
              category: 'WORK',
              order: 1,
              mentor_experiences_metadata: {
                data: [
                  {
                    job: 'Frontend Engineer',
                    company: 'XChange',
                    job_period_start: '2021',
                    job_period_end: '2024',
                    industry: 'TECH',
                    job_location: 'TWN',
                    description: '負責設計系統與前端架構',
                  },
                ],
              },
            },
            {
              id: 2,
              category: 'EDUCATION',
              order: 2,
              mentor_experiences_metadata: {
                data: [
                  {
                    school: '國立臺灣大學',
                    subject: '資訊工程學系',
                    education_period_start: '2017',
                    education_period_end: '2021',
                  },
                ],
              },
            },
          ]
        : [],
    },
  };
}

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

const MOCK_EXPERTISES = {
  code: '0',
  msg: 'ok',
  data: {
    professions: [
      {
        id: 1,
        subject_group: 'DATA',
        subject: '資料分析',
        category: 'EXPERTISE',
        language: 'zh_TW',
        profession_metadata: { desc: '', icon: '' },
      },
    ],
  },
};

function makeInterest(subject: string) {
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

const MOCK_TAG_CATALOG = {
  code: '0',
  msg: 'ok',
  data: {
    catalogs: {
      skill: {
        groups: [
          {
            subject_group: 'SKILL_GROUP',
            subject: '技術能力',
            language: 'zh_TW',
            leaves: [
              {
                tag_id: 1,
                subject_group: 'TEST_SKILL',
                subject: '測試技能',
                language: 'zh_TW',
              },
            ],
          },
        ],
      },
      topic: {
        groups: [
          {
            subject_group: 'TOPIC_GROUP',
            subject: '服務主題',
            language: 'zh_TW',
            leaves: [
              {
                tag_id: 2,
                subject_group: 'TEST_TOPIC',
                subject: '測試主題',
                language: 'zh_TW',
              },
            ],
          },
        ],
      },
      position: {
        groups: [
          {
            subject_group: 'POS_GROUP',
            subject: '工程職位',
            language: 'zh_TW',
            leaves: [
              {
                tag_id: 3,
                subject_group: 'TEST_POS',
                subject: '測試職位',
                language: 'zh_TW',
              },
            ],
          },
        ],
      },
      industry: {
        groups: [
          {
            subject_group: 'TECH',
            subject: '科技業',
            language: 'zh_TW',
            leaves: [],
          },
        ],
      },
    },
  },
};

async function seedProfileUser(
  page: Page,
  isMentor: boolean,
  avatar = ''
): Promise<void> {
  await seedMockAuthSession(page, {
    id: USER_ID,
    name: 'Test Mentee',
    avatar,
    isMentor,
    onBoarding: true,
    jobTitle: 'Frontend Engineer',
    company: 'XChange',
  });
}

/**
 * The welcome card's keyboard focus indicator must be the shared no-offset
 * ring: no outline, and exactly one visible box-shadow layer that is not a
 * white offset band (an offset leaves a detached double ring on the dark back).
 */
async function expectRingHugsCard(flip: Locator): Promise<void> {
  await expect(flip).toHaveCSS('outline-style', 'none');
  const visibleLayers = await flip.evaluate((node) =>
    getComputedStyle(node)
      .boxShadow.split(/,(?![^(]*\))/)
      .map((layer) => layer.trim())
      .filter((layer) => layer !== 'none' && !/0px 0px 0px 0px/.test(layer))
  );
  expect(visibleLayers).toHaveLength(1);
  expect(visibleLayers[0]).not.toMatch(/rgb\(255, 255, 255\)/);
}

/** Records every aria-pressed value the welcome card goes through. */
async function recordFlipStates(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (
      window as unknown as { __welcomeCardPressed: string[] }
    ).__welcomeCardPressed = seen;
    new MutationObserver(() => {
      const value = document
        .querySelector('[data-testid$="-welcome-flip-card"]')
        ?.getAttribute('aria-pressed');
      if (value && seen[seen.length - 1] !== value) seen.push(value);
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-pressed'],
    });
  });
}

async function readFlipStates(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __welcomeCardPressed?: string[] })
        .__welcomeCardPressed ?? []
  );
}

/**
 * Long skills for the +N layout checks. `/profile/card` loads the tag catalog
 * on the server, where `page.route` cannot mock it. A code missing from the
 * catalog is shown as it is, so using the text as the code gives the layout
 * the same long tags whatever the catalog holds.
 */
const LONG_SKILLS = [
  'React Server Components 進階實作',
  'TypeScript 型別體操與泛型設計',
  'Next.js App Router 效能調校',
  '軟體測試',
  '效能優化',
];

/** A real skill from the catalog the server renders with. */
async function readCatalogSkill(
  page: Page
): Promise<{ code: string; name: string }> {
  const res = await page.request.get('/api/tags/zh_TW/catalog');
  expect(res.ok()).toBe(true);
  const { want_skill: groups = [] } = (await res.json()) as {
    want_skill?: Array<{
      leaves?: Array<{ subject_group: string; subject: string }>;
    }>;
  };
  const leaf = groups
    .flatMap((group) => group.leaves ?? [])
    .find((item) => item.subject && item.subject !== item.subject_group);
  if (!leaf) throw new Error('The tag catalog has no named skill');
  return { code: leaf.subject_group, name: leaf.subject };
}

/**
 * #998 in a real browser: the mentee card has exactly one skill row, and
 * 「+N」 sits on the same row right after the last visible tag, inside the
 * row. Layout offsets are used because the card is tilted -1.5deg.
 */
async function readSkillRow(page: Page) {
  return page
    .getByTestId('mentee-card-front')
    .getByTestId('mentee-card-skills')
    .evaluate((row) => {
      const el = row as HTMLElement;
      // Compare centres: 「+N」 is a shorter pill centred beside the tags.
      const centerY = (node: HTMLElement) =>
        node.offsetTop + node.offsetHeight / 2;
      const tags = Array.from(
        el.querySelectorAll<HTMLElement>('[data-welcome-tag]')
      );
      const chip = el.querySelector<HTMLElement>(
        '[data-testid="welcome-card-more"]'
      );
      const last = tags[tags.length - 1];
      return {
        tags: tags.length,
        more: chip?.textContent?.match(/\+(\d+)/)?.[1] ?? null,
        sameRow: chip ? Math.abs(centerY(chip) - centerY(last)) <= 1 : null,
        chipAfterLast: chip ? chip.previousElementSibling === last : null,
        chipInside: chip
          ? chip.offsetLeft + chip.offsetWidth <=
            el.offsetLeft + el.clientWidth + 0.5
          : null,
        lastTagTruncated: last.scrollWidth > last.clientWidth,
        rowLines: Array.from(el.children, (c) => centerY(c as HTMLElement))
          .sort((a, b) => a - b)
          .filter((y, i, all) => i === 0 || y - all[i - 1] > 1).length,
        rowOverflows: el.scrollWidth > el.clientWidth,
      };
    });
}

async function mockDropdowns(page: Page): Promise<void> {
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/tags\/catalog/, {
    body: MOCK_TAG_CATALOG,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/countries/, {
    body: MOCK_COUNTRIES,
  });
  await mockApiRoute(page, /\/v1\/users\/zh_TW\/industries/, {
    body: MOCK_INDUSTRIES,
  });
  await mockApiRoute(page, /\/v1\/mentors\/zh_TW\/expertises/, {
    body: MOCK_EXPERTISES,
  });
  await page.route(/\/v1\/users\/zh_TW\/interests/, (route) => {
    const url = route.request().url();
    if (url.includes('INTERESTED_POSITION')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(makeInterest('測試職位')),
      });
    }
    if (url.includes('SKILL')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(makeInterest('測試技能')),
      });
    }
    if (url.includes('TOPIC')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(makeInterest('測試主題')),
      });
    }
    return route.continue();
  });
}

/** First-time mentor creation wizard (#992): asserts the current page title. */
async function expectWizardStep(page: Page, title: string): Promise<void> {
  await expect(
    page.getByRole('heading', { level: 2, name: title })
  ).toBeVisible({ timeout: 15_000 });
}

/**
 * Presses 下一步 / 完成建立 in the wizard. The wizard ignores clicks for a short
 * settle window right after a page change (so a double click cannot skip a
 * page), so wait it out like a user reading the new page would.
 */
async function clickWizardNext(page: Page, name = '下一步'): Promise<void> {
  await page.waitForTimeout(450);
  await page.getByRole('button', { name, exact: true }).click();
}

async function cropAndConfirmAvatar(page: Page): Promise<void> {
  const menteeTrigger = page.getByRole('button', { name: '點擊編輯頭像' });
  const usedMenteeDialog = await menteeTrigger.isVisible();
  if (usedMenteeDialog) {
    await menteeTrigger.click();
    await expect(page.getByRole('dialog', { name: '編輯頭像' })).toBeVisible();
  }

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: TINY_PNG_BUFFER,
  });

  const cropDialog = page.getByRole('dialog', { name: '剪裁大頭貼' });
  await expect(cropDialog).toBeVisible();

  // Wait until react-avatar-editor finishes loading and painting the image
  // onto the center of the canvas before clicking 儲存.
  const canvas = cropDialog.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect
    .poll(async () => {
      return canvas.evaluate((el: HTMLCanvasElement) => {
        const ctx = el.getContext('2d');
        if (!ctx) return 0;
        const pixel = ctx.getImageData(
          Math.floor(el.width / 2),
          Math.floor(el.height / 2),
          1,
          1
        ).data;
        return pixel[3];
      });
    })
    .toBeGreaterThan(0);

  await cropDialog.getByRole('button', { name: '儲存' }).click();
  await expect(cropDialog).toBeHidden();

  if (usedMenteeDialog) {
    const avatarDialog = page.getByRole('dialog', { name: '編輯頭像' });
    await avatarDialog.getByRole('button', { name: '儲存' }).click();
    await expect(avatarDialog).toBeHidden();
  }
}

test.describe('Profile Avatar Upload, Card Page & Become Mentor E2E (#790)', () => {
  test('選擇圖片開啟剪裁彈窗 → 儲存後觸發 S3 Presigned POST 並將新頭像網址送入 PUT /profile', async ({
    page,
  }) => {
    await seedProfileUser(page, false);
    await mockDropdowns(page);

    let presignedRequested = false;
    let s3PostCalled = false;
    let savedAvatarUrl = '';

    await page.route(
      new RegExp(`/v1/storage/presigned-url/${USER_ID}`),
      (route) => {
        presignedRequested = true;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: '0',
            msg: 'ok',
            data: {
              url: S3_BUCKET_URL,
              fields: {
                key: S3_OBJECT_KEY,
                AWSAccessKeyId: 'mock-access-key',
                'x-amz-security-token': 'mock-security-token',
                policy: 'mock-policy',
                signature: 'mock-signature',
              },
            },
          }),
        });
      }
    );

    await page.route(
      (url) => url.origin === S3_BUCKET_URL,
      (route) => {
        if (route.request().method() === 'POST') {
          s3PostCalled = true;
          return route.fulfill({ status: 204, body: '' });
        }
        return route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: TINY_PNG_BUFFER,
        });
      }
    );

    await page.route(
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            makeProfile({
              avatar: savedAvatarUrl,
            })
          ),
        })
    );

    await page.route(new RegExp(`/v1/mentors/${USER_ID}/profile$`), (route) => {
      if (route.request().method() === 'PUT') {
        const payload = route.request().postDataJSON() as { avatar?: string };
        savedAvatarUrl = payload.avatar ?? '';
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: '0', msg: 'ok', data: null }),
        });
      }
      return route.fallback();
    });

    await page.goto(`/profile/${USER_ID}/edit`);

    await expect(page.locator('input[name="name"]')).toHaveValue(
      'Test Mentee',
      { timeout: 15_000 }
    );
    await expect.poll(() => presignedRequested, { timeout: 15_000 }).toBe(true);

    await cropAndConfirmAvatar(page);

    // Background upload should immediately POST to the presigned S3 URL
    await expect.poll(() => s3PostCalled).toBe(true);

    // Submit the profile form and verify PUT /profile receives the uploaded S3 URL
    await clickEditSave(page);

    await expect(page).toHaveURL(`/profile/${USER_ID}`, { timeout: 30_000 });
    const expectedPrefix = `${S3_BUCKET_URL}/${S3_OBJECT_KEY}?v=`;
    expect(savedAvatarUrl.startsWith(expectedPrefix)).toBe(true);
    expect(savedAvatarUrl.slice(expectedPrefix.length)).toMatch(/^\d+$/);
  });

  test('S3 上傳失敗時顯示錯誤提示且不送出 PUT /profile；取消編輯離開時觸發 S3 頭像快照還原', async ({
    page,
  }) => {
    const initialAvatarUrl = `${S3_BUCKET_URL}/avatars/${USER_ID}/original-avatar.png`;
    await seedProfileUser(page, false, initialAvatarUrl);
    await mockDropdowns(page);

    let shouldFailS3Post = true;
    let s3PostCount = 0;
    let snapshotGetCount = 0;
    let putProfileCalled = false;

    await page.route(
      new RegExp(`/v1/storage/presigned-url/${USER_ID}`),
      (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: '0',
            msg: 'ok',
            data: {
              url: S3_BUCKET_URL,
              fields: {
                key: S3_OBJECT_KEY,
                AWSAccessKeyId: 'mock-access-key',
                'x-amz-security-token': 'mock-security-token',
                policy: 'mock-policy',
                signature: 'mock-signature',
              },
            },
          }),
        })
    );

    await page.route(
      (url) => url.origin === S3_BUCKET_URL,
      (route) => {
        if (route.request().method() === 'POST') {
          s3PostCount += 1;
          if (shouldFailS3Post) {
            return route.fulfill({ status: 500, body: 'S3 Internal Error' });
          }
          return route.fulfill({ status: 204, body: '' });
        }
        snapshotGetCount += 1;
        return route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: TINY_PNG_BUFFER,
        });
      }
    );

    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({ avatar: initialAvatarUrl }),
      }
    );

    await page.route(new RegExp(`/v1/mentors/${USER_ID}/profile$`), (route) => {
      if (route.request().method() === 'PUT') {
        putProfileCalled = true;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: '0', msg: 'ok', data: null }),
        });
      }
      return route.fallback();
    });

    await page.goto(`/profile/${USER_ID}/edit`);
    await expect(page.locator('input[name="name"]')).toHaveValue(
      'Test Mentee',
      { timeout: 15_000 }
    );

    // 1. S3 POST fails with 500 → clicking 儲存 shows the avatar field error
    //    (#981 routes avatar_upload failures to the field instead of the toast;
    //    the editor renders it as its own row under the avatar, #1007) and
    //    blocks PUT /profile
    await cropAndConfirmAvatar(page);
    await expect.poll(() => s3PostCount).toBe(1);

    await clickEditSave(page);
    await expect(
      page.getByTestId('mentee-avatar-error').filter({
        hasText: '頭像上傳失敗，請重新選擇。',
      })
    ).toBeVisible();
    expect(putProfileCalled).toBe(false);

    // 2. Re-crop with S3 succeeding, then click 取消 → 離開頁面 triggers rollback S3 POST
    shouldFailS3Post = false;
    await cropAndConfirmAvatar(page);
    await expect.poll(() => s3PostCount).toBe(2);
    expect(snapshotGetCount).toBeGreaterThanOrEqual(1);

    await clickEditCancel(page);
    const unsavedDialog = page.getByRole('dialog', { name: '尚未儲存的變更' });
    await expect(unsavedDialog).toBeVisible();
    await unsavedDialog.getByRole('button', { name: '離開頁面' }).click();

    // Rollback re-uploads the original avatar snapshot to S3 and navigates back to /profile/:id
    await expect.poll(() => s3PostCount).toBe(3);
    await expect(page).toHaveURL(`/profile/${USER_ID}`, { timeout: 15_000 });
    expect(putProfileCalled).toBe(false);
  });

  test('Mentee 造訪 /profile/card → 鍵盤翻卡、焦點框和減少動態', async ({
    page,
  }) => {
    await seedProfileUser(page, false);
    await mockDropdowns(page);
    const skill = await readCatalogSkill(page);

    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({
          isMentor: false,
          wantSkill: [skill.code],
          about: '前端工程師，想轉做產品設計，希望導師看作品集。',
        }),
      }
    );

    await recordFlipStates(page);
    await page.goto('/profile/card');

    await expect(
      page.getByRole('heading', { name: '學員資料建立完成' })
    ).toBeVisible({
      timeout: 15_000,
    });
    // #1004 intro: the card opens on its back face, flips to the front after
    // ~0.5s and then rests on a plain 2D -1.5deg tilt.
    const turningLayer = page.getByTestId('mentee-card-rotator');
    await expect
      .poll(() => readFlipStates(page), { timeout: 5_000 })
      .toEqual(['true', 'false']);
    await expectCardAtRest(turningLayer, '2d:-1.5');
    await expect(page.getByText('接下來，找一位導師聊聊吧。')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Test Mentee' })
    ).toBeVisible();

    await expect(page.getByTestId('mentee-card-front')).not.toContainText(
      'Frontend Engineer'
    );
    // #998: the front summarises the learner: short intro, one row of wanted
    // skills (resolved through the tag catalog) and 地區・年資. Positions
    // and topics are not on the card.
    const cardFront = page.getByTestId('mentee-card-front');
    await expect(cardFront.getByTestId('mentee-card-about')).toContainText(
      '想轉做產品設計'
    );
    await expect(
      cardFront.getByRole('group', { name: '想加強的技能' })
    ).toContainText(skill.name);
    await expect(cardFront.getByTestId('mentee-card-meta')).toHaveText(
      /台灣.*1–3 年/
    );
    await expect(cardFront).not.toContainText('測試職位');
    await expect(cardFront).not.toContainText('測試主題');
    const flip = page.getByTestId('mentee-welcome-flip-card');
    const front = page.getByTestId('mentee-card-front');
    const back = page.getByTestId('mentee-card-back');
    // #1004 evidence: front and back at rest on the -1.5deg 2D tilt (motion
    // kept) at 1280 and 390, plus a 1:1 crop of the tilted name/tags.
    await captureWelcomeCardAtRestBothViewports(
      page,
      'mentee-card',
      {
        flip,
        rotator: turningLayer,
        back,
        identity: front.locator('h2').locator('../..'),
      },
      isEvidenceCaptureEnabled()
    );

    // Capture the normal focus indicator before switching to forced colors.
    await page.emulateMedia({
      forcedColors: 'none',
      reducedMotion: 'no-preference',
    });
    // A mouse flip must not leave the card straightened: once the flip has
    // finished and the pointer leaves, it rests on the 2D tilt again (only
    // keyboard focus straightens it).
    await flip.click();
    await expect(flip).toHaveAttribute('aria-pressed', 'true');
    // Move off the card so the hover lift doesn't straighten it.
    await page.mouse.move(0, 0);
    await expectCardAtRest(turningLayer, '2d:-1.5');
    await flip.click();
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
    await page.mouse.move(0, 0);
    await expectCardAtRest(turningLayer, '2d:-1.5');

    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(flip).toBeFocused();
    await expectCardAtRest(turningLayer, 'none');
    await expectRingHugsCard(flip);
    const focusFrame = flip.locator('../..');
    await focusFrame.evaluate((node) =>
      node.scrollIntoView({ block: 'center' })
    );
    await captureEvidence(page, 'mentee-card-focus-front', {
      locator: focusFrame,
      preserveMotionStyles: true,
    });
    await flip.press('Space');
    await expect(flip).toBeFocused();
    await expect(flip).toHaveAttribute('aria-pressed', 'true');
    // Dark back face: still a single ring with no white offset gap.
    await expectRingHugsCard(flip);
    await captureEvidence(page, 'mentee-card-focus-back', {
      locator: focusFrame,
      preserveMotionStyles: true,
    });
    await flip.press('Enter');
    await expect(flip).toHaveAttribute('aria-pressed', 'false');

    // Box shadows disappear in forced colors, but the outline must remain.
    await page.emulateMedia({
      forcedColors: 'active',
      reducedMotion: 'reduce',
    });
    await expect(flip).toHaveCSS('outline-style', 'solid');
    await expect(flip).toHaveCSS('outline-width', '2px');
    await expect(front).toBeVisible();
    await expect(back).toBeHidden();
    await expect(turningLayer).toHaveCSS('transition-duration', '0s');
    await flip.press('Space');
    await expect(flip).toBeFocused();
    await expect(flip).toHaveAttribute('aria-pressed', 'true');
    await expect(flip).toHaveCSS('outline-width', '2px');
    await expect(turningLayer).toHaveCSS('transform', 'none');
    await expect(front).toBeHidden();
    await expect(back).toBeVisible();
    await flip.press('Enter');
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
    await expect(front).toBeVisible();

    // #1004: with reduced motion the card opens straight on its front face:
    // no intro flip, no tilt, no 3D context. (The synthetic user's SSR fetch
    // returns null here, so the card mounts client-side with the real media
    // query and never reports the back face.)
    await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' });
    await page.reload();
    await expect(
      page.getByRole('heading', { name: '學員資料建立完成' })
    ).toBeVisible({ timeout: 15_000 });
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
    expect(await readFlipStates(page)).toEqual(['false']);
    await expect(turningLayer).toHaveCSS('transform', 'none');
    await expect(turningLayer).toHaveCSS('transform-style', 'flat');
    await page.waitForTimeout(1_500);
    expect(await readFlipStates(page)).toEqual(['false']);
    await expect(turningLayer).toHaveCSS('transform', 'none');

    await page.emulateMedia({
      forcedColors: 'none',
      reducedMotion: 'no-preference',
    });
  });

  test('Mentee 完成頁的編輯資料與兩個按鈕導向編輯頁、個人頁與導師列表', async ({
    page,
  }) => {
    await seedProfileUser(page, false);
    await mockDropdowns(page);
    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({ isMentor: false }),
      }
    );
    await page.goto('/profile/card');
    // Jack 12/03: the learner card footer is Bonny's 「編輯資料」, not the
    // old 「點卡片翻面」 hint text.
    await expect(page.getByTestId('mentee-welcome-flip-card')).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await expect(page.getByText('點卡片翻面')).toHaveCount(0);
    await page
      .getByTestId('mentee-card-footer')
      .getByRole('button', { name: '編輯資料' })
      .click();
    await expect(page).toHaveURL(`/profile/${USER_ID}/edit`, {
      timeout: 30_000,
    });

    await page.goto('/profile/card');
    await page.getByRole('button', { name: '前往個人頁' }).click();
    await expect(page).toHaveURL(`/profile/${USER_ID}`, { timeout: 30_000 });

    await page.goto('/profile/card');
    await page.getByRole('button', { name: '開始尋找導師' }).click();
    await expect(page).toHaveURL('/mentor-pool', { timeout: 30_000 });
  });

  test('學員小卡技能只有一列、「+N」緊貼最後一個標籤，卡高固定 490（390 / 1280，#998）', async ({
    page,
  }) => {
    await seedProfileUser(page, false);
    await mockDropdowns(page);
    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({
          isMentor: false,
          wantPosition: ['POS_0', 'POS_1', 'POS_2'],
          wantSkill: LONG_SKILLS,
          wantTopic: ['TOPIC_0', 'TOPIC_1'],
        }),
      }
    );

    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/profile/card');
      await expect(
        page.getByTestId('mentee-welcome-flip-card')
      ).toHaveAttribute('aria-pressed', 'false', { timeout: 15_000 });
      const front = page.getByTestId('mentee-card-front');
      await expect(
        front.getByRole('group', { name: '想加強的技能' })
      ).toContainText('React Server Components');

      // Fonts settle before the row measures; poll until the layout is final.
      await expect
        .poll(async () => (await readSkillRow(page)).more)
        .not.toBeNull();
      const skills = await readSkillRow(page);

      // Long skills: trailing tags fold into 「+N」, which counts skills only
      // (5 picked; the 3 positions and 2 topics are not on the card).
      expect(skills.tags).toBeGreaterThanOrEqual(1);
      expect(skills.tags).toBeLessThan(5);
      expect(Number(skills.more)).toBe(5 - skills.tags);
      expect(skills.sameRow).toBe(true);
      expect(skills.chipAfterLast).toBe(true);
      expect(skills.chipInside).toBe(true);
      expect(skills.rowLines).toBe(1);
      expect(skills.rowOverflows).toBe(false);
      await expect(front.getByTestId('mentee-card-skills')).toHaveCount(1);

      // Fixed 490px card; the footer button stays visible and clickable.
      await expect
        .poll(() =>
          front.evaluate((node) => (node as HTMLElement).offsetHeight)
        )
        .toBe(490);
      await expect(
        front.getByRole('button', { name: '編輯資料' })
      ).toBeEnabled();
    }
  });

  test('學員小卡單一技能太長時以省略號收尾，不擠走「+N」 (#998)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await seedProfileUser(page, false);
    await mockDropdowns(page);
    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({
          isMentor: false,
          wantSkill: LONG_SKILLS.slice(0, 3),
        }),
      }
    );
    await page.goto('/profile/card');
    await expect(page.getByTestId('mentee-welcome-flip-card')).toHaveAttribute(
      'aria-pressed',
      'false',
      { timeout: 15_000 }
    );
    // The tag at 320px (275px row) is wider than the row: one tag, truncated.
    await expect.poll(async () => (await readSkillRow(page)).more).toBe('2');
    const skills = await readSkillRow(page);
    expect(skills).toMatchObject({
      tags: 1,
      lastTagTruncated: true,
      sameRow: true,
      chipInside: true,
      rowLines: 1,
    });
  });

  test('學員資料很少（只有姓名）時各列收起，卡高仍 490 且編輯資料可點 (#998)', async ({
    page,
  }) => {
    await seedProfileUser(page, false);
    await mockDropdowns(page);
    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({
          isMentor: false,
          wantPosition: [],
          wantSkill: [],
          wantTopic: [],
          location: '',
          yearsOfExperience: '',
        }),
      }
    );
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/profile/card');
      await expect(
        page.getByTestId('mentee-welcome-flip-card')
      ).toHaveAttribute('aria-pressed', 'false', { timeout: 15_000 });
      const front = page.getByTestId('mentee-card-front');
      await expect(
        front.getByRole('heading', { name: 'Test Mentee' })
      ).toBeVisible();
      for (const id of [
        'mentee-card-about',
        'mentee-card-skills',
        'mentee-card-meta',
      ]) {
        await expect(front.getByTestId(id)).toHaveCount(0);
      }
      await expect(front.getByRole('group')).toHaveCount(0);
      await expect
        .poll(() =>
          front.evaluate((node) => (node as HTMLElement).offsetHeight)
        )
        .toBe(490);
      await expect(
        front.getByRole('button', { name: '編輯資料' })
      ).toBeEnabled();
    }
    await page
      .getByTestId('mentee-card-footer')
      .getByRole('button', { name: '編輯資料' })
      .click();
    await expect(page).toHaveURL(`/profile/${USER_ID}/edit`, {
      timeout: 30_000,
    });
  });

  test('學員長姓名在手機上以「…」截斷，小卡維持固定 490 高 (Bonny Q3)', async ({
    page,
  }) => {
    const name = '陳大明亞歷山大安東尼Christopher';
    await page.setViewportSize({ width: 320, height: 844 });
    await seedProfileUser(page, false);
    await mockDropdowns(page);
    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      {
        body: makeProfile({ name, isMentor: false }),
      }
    );
    await page.goto('/profile/card');
    const heading = page.getByRole('heading', { name, exact: true });
    await expect(heading).toBeVisible();
    // One line ending in an ellipsis; the card keeps its fixed height and
    // the footer stays in place.
    // Layout height, not client rects: the card is tilted -1.5deg, so text
    // runs on one line report slightly different rotated tops.
    await expect
      .poll(() =>
        heading.evaluate((node) => {
          const el = node as HTMLElement;
          return el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight);
        })
      )
      .toBe(1);
    await expect(heading).toHaveCSS('text-overflow', 'ellipsis');
    await expect
      .poll(() =>
        heading.evaluate((node) => node.scrollWidth > node.clientWidth)
      )
      .toBe(true);
    await expect
      .poll(() =>
        page
          .getByTestId('mentee-card-front')
          .evaluate((node) => (node as HTMLElement).offsetHeight)
      )
      .toBe(490);
    await captureEvidence(page, 'mentee-card-long-name', { fullPage: true });
  });

  test('Mentor 造訪 /profile/card → 顯示 D-2 Mentor 資料已建立完成翻面小卡，點擊「前往導師頁」導向 /profile/:id', async ({
    page,
  }) => {
    const seededMentorId = '7482008160728084';
    await seedMockAuthSession(page, {
      id: seededMentorId,
      name: 'Mentee',
      avatar: '',
      isMentor: true,
      onBoarding: true,
      jobTitle: 'Frontend Engineer',
      company: 'XChange',
    });

    await mockApiRoute(
      page,
      new RegExp(`/v1/mentors/${seededMentorId}/zh_TW/profile`),
      {
        body: {
          ...makeProfile({
            name: 'Mentee',
            isMentor: true,
            about: '資深前端導師',
          }),
          data: {
            ...makeProfile({
              name: 'Mentee',
              isMentor: true,
              about: '資深前端導師',
            }).data,
            user_id: Number(seededMentorId),
          },
        },
      }
    );

    await page.goto('/profile/card');

    await expect(
      page.getByRole('heading', { name: 'Mentor 資料已建立完成' })
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: 'Mentee' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: '成為導師' })
    ).not.toBeVisible();

    const flipCard = page.getByTestId('mentor-welcome-flip-card');
    await expect(flipCard).toHaveAttribute('aria-pressed', 'false');
    await flipCard.click();
    await expect(flipCard).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'true'
    );
    await expect(page.getByTestId('mentor-card-back')).toHaveAttribute(
      'aria-hidden',
      'false'
    );
    // Jack 12/03 (v76): same headline layout as the mentee back face.
    await expect(page.getByTestId('mentor-card-back')).toContainText(
      '歡迎成為X-Talent 導師'
    );
    await expect(page.getByText('WELCOME TO X-TALENT')).toHaveCount(0);

    // Verify native <button> keyboard Space and Enter flip without double-toggle (#961)
    await flipCard.focus();
    await page.keyboard.press('Space');
    await expect(flipCard).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('mentor-card-front')).toHaveAttribute(
      'aria-hidden',
      'false'
    );

    await page.keyboard.press('Enter');
    await expect(flipCard).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('mentor-card-back')).toHaveAttribute(
      'aria-hidden',
      'false'
    );

    const setupScheduleBtn = page.getByRole('button', {
      name: '設定時段',
    });
    await expect(setupScheduleBtn).toBeVisible();
    await setupScheduleBtn.click();

    await expect(page).toHaveURL(
      new RegExp(`/profile/${seededMentorId}(?:\\?open-schedule=true)?$`),
      { timeout: 15_000 }
    );
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });

    // Also verify 前往導師頁 from /profile/card navigates cleanly to /profile/:id
    await page.goto('/profile/card');
    const backToProfileBtn = page.getByRole('button', {
      name: '前往導師頁',
    });
    await expect(backToProfileBtn).toBeVisible({ timeout: 15_000 });
    await backToProfileBtn.click();

    await expect(page).toHaveURL(`/profile/${seededMentorId}`, {
      timeout: 15_000,
    });

    // #1004 evidence (last, on a fresh load so the slower evidence settling
    // never overlaps the navigation checks above): D-2 completion page with
    // the card at rest on its -1.5deg 2D tilt, front and back, 1280 and 390.
    await page.goto('/profile/card');
    await expect(
      page.getByRole('heading', { name: 'Mentor 資料已建立完成' })
    ).toBeVisible({ timeout: 15_000 });
    await captureWelcomeCardAtRestBothViewports(
      page,
      'mentor-completion',
      {
        flip: flipCard,
        rotator: page.getByTestId('mentor-card-rotator'),
        back: page.getByTestId('mentor-card-back'),
        identity: page
          .getByTestId('mentor-card-front')
          .locator('h2')
          .locator('../..'),
      },
      isEvidenceCaptureEnabled()
    );
  });

  test('Mentee 進入 ?mentor-onboarding=true → 透過 UI 補齊所有 Mentor 必填欄位後以 is_mentor=true 送出，並可於 /mentor-pool 搜尋', async ({
    page,
  }) => {
    const avatarUrl = `${S3_BUCKET_URL}/${S3_OBJECT_KEY}`;
    await seedProfileUser(page, false, avatarUrl);
    await mockDropdowns(page);

    await page.route(
      (url) => url.origin === S3_BUCKET_URL,
      (route) =>
        route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: TINY_PNG_BUFFER,
        })
    );

    let upgradedToMentor = false;
    let submittedPayload: Record<string, unknown> | null = null;

    await page.route(
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            makeProfile({
              isMentor: upgradedToMentor,
              avatar: avatarUrl,
              about: upgradedToMentor ? '我擁有豐富的前端與職涯輔導經驗' : '',
              includeMentorFields: upgradedToMentor,
            })
          ),
        })
    );

    await page.route(new RegExp(`/v1/mentors/${USER_ID}/profile$`), (route) => {
      if (route.request().method() === 'PUT') {
        submittedPayload = route.request().postDataJSON() as Record<
          string,
          unknown
        >;
        upgradedToMentor = true;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: '0', msg: 'ok', data: null }),
        });
      }
      return route.fallback();
    });

    await page.goto(`/profile/${USER_ID}/edit?mentor-onboarding=true`);

    // First-time mentor creation is a 6-step wizard (#992). Even though
    // session.user.isMentor is false, ?mentor-onboarding=true opens it and
    // marks Header 成為導師 as current page (#961).
    await expectWizardStep(page, '歡迎註冊成為導師');
    await expect(
      page.getByRole('banner').getByRole('link', { name: '成為導師' })
    ).toHaveAttribute('aria-current', 'page');

    // Step 1: LinkedIn is required for first-time mentors (#992).
    await clickWizardNext(page);
    await expect(page.getByText('請輸入 LinkedIn 連結')).toBeVisible();
    await page
      .getByPlaceholder('https://www.linkedin.com/in/yourname')
      .fill('https://www.linkedin.com/in/test-mentee');
    await clickWizardNext(page);

    // Step 2: 上傳照片 opens the avatar file picker (#1008).
    await expectWizardStep(page, '基本資料');
    const fileChooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '上傳照片', exact: true }).click();
    await fileChooser;

    // Guidelines and 關於我 are validated before leaving the page (#961).
    await clickWizardNext(page);
    await expect(page.getByText('請閱讀並勾選同意導師規範')).toBeVisible();
    await expect(page.getByText('請填寫關於我')).toBeVisible();
    await page.getByRole('button', { name: '查看規範' }).click();
    await expect(page.getByText('真實身分')).toBeVisible();
    await page
      .getByRole('checkbox', { name: /我已閱讀並同意導師規範/ })
      .click();
    await page
      .locator('textarea[name="about"]')
      .fill('我擁有豐富的前端與職涯輔導經驗');
    await clickWizardNext(page);

    // Step 3: services and skills.
    await expectWizardStep(page, '服務與專長');
    await clickWizardNext(page);
    await expect(page.getByText('請至少選擇一項服務')).toBeVisible();
    await expect(page.getByText('請至少選擇一項技能')).toBeVisible();
    expect(submittedPayload).toBeNull();

    // Select at least one topic in '我能提供的服務' (#have_topic)
    await page
      .locator('#have_topic')
      .getByRole('button', { name: '新增服務' })
      .click();
    // The dialog shared with the mentee wizard (#1069): 完成 closes it and
    // keeps the pick.
    const topicDialog = page.getByRole('dialog');
    await topicDialog.getByRole('checkbox').first().click();
    await topicDialog.getByRole('button', { name: '完成' }).click();
    await expect(topicDialog).toBeHidden();

    // 3. Select at least one skill in '專業能力' (#have_skill)
    await page
      .locator('#have_skill')
      .getByRole('button', { name: '新增技能' })
      .click();
    const skillDialog = page.getByRole('dialog');
    await skillDialog.getByRole('checkbox').first().click();
    await page.keyboard.press('Escape');
    await expect(skillDialog).toBeHidden();
    await clickWizardNext(page);

    // Step 4: at least one work experience (#work_experiences)
    await expectWizardStep(page, '工作經驗');
    const workSection = page.locator('#work_experiences');
    await expect(workSection.getByRole('button', { name: '新增' })).toBeVisible(
      { timeout: 15_000 }
    );
    await clickWizardNext(page);
    await expect(page.getByText('請填寫至少一項工作經歷')).toBeVisible();
    await workSection.getByRole('button', { name: '新增' }).click();
    await workSection
      .locator('input[name="work_experiences.0.job"]')
      .fill('Senior Frontend Engineer');
    await workSection
      .locator('input[name="work_experiences.0.company"]')
      .fill('XChange');
    // Every select starts on 請選擇 (#1008): 開始年份, 結束年份, 產業, 地點.
    const workSelects = workSection.locator('button[role="combobox"]');
    await expect(workSelects).toHaveText(Array(4).fill('請選擇'));
    await workSelects.nth(0).click();
    await page.getByRole('option', { name: '2021' }).click();
    await workSelects.nth(1).click();
    await page.getByRole('option', { name: '至今' }).click();
    await workSelects.nth(2).click();
    await page.getByRole('option').first().click();
    await workSelects.nth(3).click();
    await page.getByRole('option', { name: '台灣' }).click();
    await workSection
      .locator('textarea[name="work_experiences.0.description"]')
      .fill('負責設計系統與前端架構');
    await clickWizardNext(page);

    // Step 5: at least one education entry (#educations)
    await expectWizardStep(page, '教育經歷');
    const eduSection = page.locator('#educations');
    await expect(eduSection.getByRole('button', { name: '新增' })).toBeVisible({
      timeout: 15_000,
    });
    await clickWizardNext(page);
    await expect(page.getByText('請填寫至少一項學歷')).toBeVisible();
    await eduSection.getByRole('button', { name: '新增' }).click();
    // 學校名稱, 開始年份, 結束年份
    const eduSelects = eduSection.getByRole('combobox');
    await expect(eduSelects).toHaveText(Array(3).fill('請選擇'));
    await eduSelects.nth(0).click();
    await page.getByRole('option', { name: '國立臺灣大學' }).click();
    await eduSection
      .locator('input[name="educations.0.subject"]')
      .fill('資訊工程學系');
    await eduSelects.nth(1).click();
    await page.getByRole('option', { name: '2017' }).click();
    await eduSelects.nth(2).click();
    await page.getByRole('option', { name: '2021' }).click();
    await clickWizardNext(page);

    // Step 6: optional links (LinkedIn is not asked again), then submit.
    await expectWizardStep(page, '個人連結');
    await expect(
      page.getByPlaceholder('https://www.facebook.com/yourname')
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByPlaceholder('https://www.linkedin.com/in/yourname')
    ).toHaveCount(0);
    await captureEvidence(page, 'become-mentor-wizard-step6-links');
    await clickWizardNext(page, '完成建立');

    // Should PUT with is_mentor: true and redirect to /profile/card
    await expect(page).toHaveURL('/profile/card', { timeout: 30_000 });
    expect(submittedPayload).not.toBeNull();
    expect(submittedPayload?.['is_mentor']).toBe(true);
    expect(JSON.stringify(submittedPayload)).toContain(
      'linkedin.com/in/test-mentee'
    );
    expect(submittedPayload?.['about']).toBe('我擁有豐富的前端與職涯輔導經驗');
    expect(submittedPayload?.['want_position']).toEqual(['TEST_POS']);
    expect(submittedPayload?.['want_skill']).toEqual(['TEST_SKILL']);
    expect(submittedPayload?.['want_topic']).toEqual(['TEST_TOPIC']);
    expect(
      Array.isArray(submittedPayload?.['have_topic']) &&
        (submittedPayload?.['have_topic'] as unknown[]).length > 0
    ).toBe(true);
    expect(
      Array.isArray(submittedPayload?.['have_skill']) &&
        (submittedPayload?.['have_skill'] as unknown[]).length > 0
    ).toBe(true);
    expect(
      Array.isArray(submittedPayload?.['experiences']) &&
        (submittedPayload?.['experiences'] as unknown[]).length >= 2
    ).toBe(true);

    // Verify /profile/card displays D-2 Mentor completion state
    await expect(
      page.getByRole('heading', { name: 'Mentor 資料已建立完成' })
    ).toBeVisible({
      timeout: 15_000,
    });

    // Verify the upgraded Mentor can be searched and found in /mentor-pool
    await page.route(/\/v1\/mentors(\?|$)/, (route, request) => {
      const keyword = new URL(request.url()).searchParams.get('search_pattern');
      const mentors =
        keyword === 'Test Mentee'
          ? [
              {
                user_id: Number(USER_ID),
                name: 'Test Mentee',
                avatar: '',
                job_title: 'Senior Frontend Engineer',
                company: 'XChange',
                years_of_experience: 'ONE_TO_THREE_YEARS',
                location: 'TWN',
                linkedin_profile: '',
                interested_positions: ['TEST_POS'],
                skills: ['TEST_SKILL'],
                topics: ['TEST_TOPIC'],
                industry: '科技業',
                language: 'zh_TW',
                personal_statement: '熱愛前端開發與職涯交流',
                about: '我擁有豐富的前端與職涯輔導經驗',
                seniority_level: 'SENIOR',
                expertises: ['資料分析'],
                experiences: [],
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-02T00:00:00Z',
              },
            ]
          : [];
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: '0',
          msg: 'ok',
          data: { mentors, next_id: 0 },
        }),
      });
    });

    await page.goto('/mentor-pool?q=initial');
    const searchInput = page.locator(
      'input[placeholder="搜尋有興趣職位、公司或是想精進的領域"]'
    );
    await expect(searchInput).toBeVisible({ timeout: 15_000 });
    await searchInput.fill('Test Mentee');
    await page.getByRole('button', { name: '搜尋' }).click();

    const mentorCard = page
      .locator('article')
      .filter({ hasText: 'Test Mentee' });
    await expect(mentorCard).toBeVisible({ timeout: 15_000 });
    await expect(mentorCard).toContainText('Senior Frontend Engineer');
  });

  test('onBoarding=false 的學員點擊 Header「成為導師」直接進入建立導師資料編輯頁（不跳轉 /auth/onboarding），且導覽列「成為導師」顯示當前頁青綠底線與預設頭像提示 (#969)', async ({
    page,
  }) => {
    await seedMockAuthSession(page, {
      id: USER_ID,
      name: 'Test Mentee',
      onBoarding: false,
      isMentor: false,
      avatar: 'default_1',
    });
    await mockDropdowns(page);

    await page.route(
      new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
      (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            makeProfile({
              isMentor: false,
              avatar: 'default_1',
              about: '',
              includeMentorFields: false,
            })
          ),
        })
    );

    await page.goto('/auth/onboarding');
    const headerBecomeMentor = page
      .getByRole('banner')
      .getByRole('link', { name: '成為導師' });
    await expect(headerBecomeMentor).toBeVisible({ timeout: 15_000 });
    await headerBecomeMentor.click();

    // The mentee wizard asks before leaving through a header link (#1022).
    const leaveDialog = page.getByRole('dialog', { name: '離開資料建立' });
    await expect(leaveDialog).toBeVisible();
    await leaveDialog.getByRole('button', { name: '離開' }).click();

    await expect(page).toHaveURL(
      `/profile/${USER_ID}/edit?mentor-onboarding=true`,
      { timeout: 20_000 }
    );
    // The 「建立導師資料」 eyebrow was removed (#1005, Jack 12/01).
    await expect(page.getByText('建立導師資料')).toHaveCount(0);
    await expectWizardStep(page, '歡迎註冊成為導師');
    await expect(headerBecomeMentor).toHaveAttribute('aria-current', 'page');
    await captureEvidence(page, 'become-mentor-wizard-step1');

    // Step 2 holds the real-photo hint and the guidelines (#969 / #961).
    await page
      .getByPlaceholder('https://www.linkedin.com/in/yourname')
      .fill('https://www.linkedin.com/in/test-mentee');
    await clickWizardNext(page);
    await expectWizardStep(page, '基本資料');
    await expect(page.getByText('預覽頭像不能代替本人照片')).toBeVisible();

    await captureEvidence(page, 'become-mentor-d1-edit', { fullPage: true });

    await page.getByRole('button', { name: '查看規範' }).click();
    await expect(page.getByText('真實身分')).toBeVisible();
    await captureEvidence(page, 'become-mentor-d1-guidelines-expanded');

    await page.setViewportSize({ width: 390, height: 844 });
    await captureEvidence(page, 'become-mentor-d1-edit-mobile', {
      fullPage: true,
    });
  });
});

/**
 * Opens the first-time mentor wizard (#992) with existing mentor data
 * (services, skills, one work experience, one education) so every step can
 * be left without filling it in again.
 */
async function openMentorWizardWithData(page: Page): Promise<void> {
  const avatarUrl = `${S3_BUCKET_URL}/${S3_OBJECT_KEY}`;
  await seedProfileUser(page, false, avatarUrl);
  await mockDropdowns(page);
  await page.route(
    (url) => url.origin === S3_BUCKET_URL,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: TINY_PNG_BUFFER,
      })
  );
  // Existing mentor data (services, skills, work, education) so every
  // step can be left without filling it in again.
  await page.route(
    new RegExp(`/v1/mentors/${USER_ID}/zh_TW/profile`),
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          makeProfile({
            isMentor: false,
            avatar: avatarUrl,
            about: '我擁有豐富的前端與職涯輔導經驗',
            includeMentorFields: true,
          })
        ),
      })
  );

  await page.goto(`/profile/${USER_ID}/edit?mentor-onboarding=true`);
  await expectWizardStep(page, '歡迎註冊成為導師');
}

/** From 歡迎註冊成為導師, walks 下一步 to 工作經驗 (step 4). */
async function walkMentorWizardToWork(page: Page): Promise<void> {
  await page
    .getByPlaceholder('https://www.linkedin.com/in/yourname')
    .fill('https://www.linkedin.com/in/test-mentee');
  await clickWizardNext(page);
  await expectWizardStep(page, '基本資料');
  await page.getByRole('checkbox', { name: /我已閱讀並同意導師規範/ }).click();
  await clickWizardNext(page);
  await expectWizardStep(page, '服務與專長');
  await clickWizardNext(page);
  await expectWizardStep(page, '工作經驗');
}

test.describe('Mentor onboarding wizard scroll (#1003)', () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 720 },
  ]) {
    test(`${viewport.width}px: after 下一步 / 上一步 the card top and progress bar sit below the fixed header and the step title has focus`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openMentorWizardWithData(page);

      // Step 1 → 2
      await page
        .getByPlaceholder('https://www.linkedin.com/in/yourname')
        .fill('https://www.linkedin.com/in/test-mentee');
      await scrollToBottom(page);
      await clickWizardNext(page);
      await expectCardTopBelowHeader(page, '基本資料');

      // Step 2 → 3
      await page
        .getByRole('checkbox', { name: /我已閱讀並同意導師規範/ })
        .click();
      await scrollToBottom(page);
      await clickWizardNext(page);
      await expectCardTopBelowHeader(page, '服務與專長');

      // Step 3 → 4
      await scrollToBottom(page);
      await clickWizardNext(page);
      await expectCardTopBelowHeader(page, '工作經驗');
      await captureEvidence(
        page,
        `mentor-wizard-scroll-work-${viewport.width}`
      );

      // Step 4 → 5
      await scrollToBottom(page);
      await clickWizardNext(page);
      await expectCardTopBelowHeader(page, '教育經歷');

      // Step 5 → 6 (last step: the primary action becomes 完成建立)
      await scrollToBottom(page);
      await clickWizardNext(page);
      await expectCardTopBelowHeader(page, '個人連結');
      await expect(
        page.getByRole('button', { name: '完成建立', exact: true })
      ).toBeVisible();
      await captureEvidence(
        page,
        `mentor-wizard-scroll-links-${viewport.width}`
      );

      // 上一步 from the bottom: 6 → 5 → 4 → 3
      await scrollToBottom(page);
      await clickWizardPrev(page);
      await expectCardTopBelowHeader(page, '教育經歷');
      await scrollToBottom(page);
      await clickWizardPrev(page);
      await expectCardTopBelowHeader(page, '工作經驗');
      await scrollToBottom(page);
      await clickWizardPrev(page);
      await expectCardTopBelowHeader(page, '服務與專長');
      await captureEvidence(
        page,
        `mentor-wizard-scroll-prev-${viewport.width}`
      );
    });
  }

  // #1005 QA: the 工作經驗 wrapper with two entries is taller than the card's
  // content area. A failed 下一步 must reveal the empty 2nd entry's own field
  // (label + input + error) inside it, not the wrapper top, which would leave
  // the focused input out of view (#1020: the card scrolls, not the window).
  test("390px: a failed 下一步 with an empty 2nd work experience reveals that entry's 職稱 field below the header", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openMentorWizardWithData(page);
    await walkMentorWizardToWork(page);

    await page.getByRole('button', { name: '新增工作經驗' }).click();
    const jobInputs = page.getByRole('textbox', { name: '職稱' });
    await expect(jobInputs).toHaveCount(2);

    // The page itself can scroll again (site footer, #1067): start at its top,
    // so scrollY below shows that only the card's content area moved.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await clickWizardNext(page);

    const secondJob = jobInputs.nth(1);
    await expect(secondJob).toHaveAttribute('aria-invalid', 'true');
    await expect(secondJob).toBeFocused();
    await expectWizardStep(page, '工作經驗');

    // Let the smooth scroll settle, then measure the field block.
    await page.waitForTimeout(1200);
    const m = await secondJob.evaluate((input) => {
      const item = input.closest('[data-form-item]') ?? input;
      const rect = item.getBoundingClientRect();
      const wrapper = document
        .getElementById('work_experiences')
        ?.getBoundingClientRect();
      return {
        headerBottom:
          document.querySelector('header')?.getBoundingClientRect().bottom ?? 0,
        itemTop: rect.top,
        itemBottom: rect.bottom,
        wrapperHeight: wrapper?.height ?? 0,
        viewportHeight: window.innerHeight,
        scrollY: window.scrollY,
        // The card is a fixed frame (#1020): its content area scrolls.
        area: input
          .closest('[data-testid="step-form-scroll"]')
          ?.getBoundingClientRect(),
      };
    });
    // The scenario: the wrapper is taller than the card's visible content
    // area, so the field only fits after the area scrolled to it.
    expect(m.area).toBeDefined();
    expect(m.wrapperHeight).toBeGreaterThan(m.area!.height);
    // The whole 職稱 block is inside the visible part of the card content
    // area, below the fixed header, and the window itself did not scroll.
    expect(m.itemTop).toBeGreaterThanOrEqual(m.area!.top - 0.5);
    expect(m.itemBottom).toBeLessThanOrEqual(m.area!.bottom + 0.5);
    expect(m.itemTop).toBeGreaterThanOrEqual(m.headerBottom);
    expect(m.itemBottom).toBeLessThanOrEqual(m.viewportHeight);
    expect(m.scrollY).toBe(0);
    await captureEvidence(page, 'mentor-wizard-second-work-error-390');
  });
});

/**
 * Design Hub layout of mentor step 2 (#1060): guidelines card between the
 * avatar and 地區, the three selects on one desktop row, one column on a phone.
 */
test.describe('Mentor onboarding step 2 layout (#1060)', () => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    test(`${viewport.width}px: left title, guidelines under the avatar, selects ${viewport.width === 390 ? 'stacked' : 'on one row'}, no sideways scroll`, async ({
      browser,
      baseURL,
    }) => {
      const isPhone = viewport.width === 390;
      // Phone mode: overlay scrollbar, as on a real phone.
      const context = await browser.newContext({
        baseURL,
        viewport,
        isMobile: isPhone,
        hasTouch: isPhone,
      });
      const page = await context.newPage();
      await openMentorWizardWithData(page);
      await page
        .getByPlaceholder('https://www.linkedin.com/in/yourname')
        .fill('https://www.linkedin.com/in/test-mentee');
      await clickWizardNext(page);
      await expectWizardStep(page, '基本資料');
      await expect(page.getByText(/^Hi /)).toHaveCount(0);

      const box = async (selector: string) => {
        const b = await page.locator(selector).boundingBox();
        expect(b, selector).not.toBeNull();
        return b!;
      };
      const title = await box('[data-step-heading]');
      const avatar = await box('#avatarFile');
      const card = await box('#agreed_guidelines');
      const location = await box('#location');
      const years = await box('#years_of_experience');
      const industry = await box('#industry');

      expect(Math.abs(title.x - card.x)).toBeLessThanOrEqual(1);
      expect(card.y).toBeGreaterThanOrEqual(avatar.y + avatar.height);
      expect(location.y).toBeGreaterThanOrEqual(card.y + card.height);

      if (isPhone) {
        expect(years.y).toBeGreaterThan(location.y);
        expect(industry.y).toBeGreaterThan(years.y);
        expect(industry.width).toBeCloseTo(location.width, 0);
        // 查看規範 stays on the checkbox row.
        const label = (await page
          .getByText('我已閱讀並同意導師規範', { exact: true })
          .boundingBox())!;
        const toggle = (await page
          .getByRole('button', { name: '查看規範' })
          .boundingBox())!;
        expect(toggle.y).toBeLessThan(label.y + label.height);
      } else {
        expect(Math.abs(years.y - location.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(industry.y - location.y)).toBeLessThanOrEqual(1);
        expect(years.width).toBeCloseTo(location.width, 0);
        expect(industry.width / location.width).toBeCloseTo(1.2, 1);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
      await captureEvidence(page, `mentor-wizard-step-2-${viewport.width}`);

      await expect(page.locator('.bg-background-onboarding')).toHaveCSS(
        'background-color',
        'rgb(248, 250, 251)'
      );
      const prev = page.getByRole('button', { name: '上一步', exact: true });
      await expect(prev).toHaveCSS('color', 'rgb(71, 77, 87)');
      await expect(prev).toHaveCSS('font-weight', '400');

      // Tab from 產業 to 關於我: the whole textarea and its focus ring show
      // above the card's button row.
      await page.locator('#industry').getByRole('combobox').focus();
      await page.keyboard.press('Tab');
      const about = page.locator('textarea[name="about"]');
      await expect(about).toBeFocused();
      await expect(async () => {
        const field = (await about.boundingBox())!;
        const actions = await box('[data-testid="step-form-actions"]');
        expect(field.y + field.height + 2).toBeLessThanOrEqual(actions.y);
      }).toPass({ timeout: 3_000 });

      // 下一步 without agreeing: scrolled to the bottom first, the card must
      // scroll back so the checkbox and its error are fully visible.
      await page.locator('textarea[name="about"]').scrollIntoViewIfNeeded();
      await clickWizardNext(page);
      const checkbox = page.getByRole('checkbox', {
        name: /我已閱讀並同意導師規範/,
      });
      await expect(checkbox).toBeFocused();
      await expect(checkbox).toBeInViewport({ ratio: 1 });
      await expect(page.getByText('請閱讀並勾選同意導師規範')).toBeInViewport({
        ratio: 1,
      });
      await expectWizardStep(page, '基本資料');
      await captureEvidence(
        page,
        `mentor-wizard-step-2-error-${viewport.width}`
      );
      await context.close();
    });
  }
});

/**
 * #1020: first-time mentor creation (profile edit with ?mentor-onboarding=true)
 * gets the same fixed-height card and site footer as the mentee wizard, and
 * the mentor prototype's 48px / 16px buttons on a phone.
 */
test.describe('Mentor onboarding fixed-height card above the site footer (#1020, #1067)', () => {
  test('1440x900: same card height on every step, centred above the site footer, 82x44 buttons', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMentorWizardWithData(page);

    const first = await (async () => {
      await page.waitForTimeout(700);
      return measureOnboardingLayout(page);
    })();
    expect(Math.abs(first.cardHeight - 608)).toBeLessThanOrEqual(1);
    expect(Math.abs(first.gapAbove - first.gapBelow)).toBeLessThanOrEqual(1);
    expect(
      Math.abs(first.footerTop! - (first.innerHeight - 70))
    ).toBeLessThanOrEqual(1);
    expect(first.footerCount).toBe(1);
    expect(first.hasSiteFooter).toBe(true);

    await walkMentorWizardToWork(page);
    await page.waitForTimeout(700);
    const work = await measureOnboardingLayout(page);
    expect(Math.abs(work.cardHeight - first.cardHeight)).toBeLessThanOrEqual(1);
    expect(Math.abs(work.gapAbove - work.gapBelow)).toBeLessThanOrEqual(1);
    expect(Math.abs(work.cardTop - first.cardTop)).toBeLessThanOrEqual(1);
    for (const b of work.buttons) {
      expect(b.height).toBeCloseTo(44, 0);
      expect(b.fontSize).toBe('14px');
    }
    await captureEvidence(page, 'mentor-wizard-fixed-card-1440x900');
  });

  test('390x844: site footer, no horizontal scroll, buttons 48px high with 16px text (上一步 / 下一步 88x48)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openMentorWizardWithData(page);
    await walkMentorWizardToWork(page);
    await page.waitForTimeout(700);

    const m = await measureOnboardingLayout(page);
    expect(m.footerCount).toBe(1);
    expect(m.hasSiteFooter).toBe(true);
    expect(m.pageScrollWidth).toBeLessThanOrEqual(m.innerWidth);
    expect(m.buttons.map((b) => b.text)).toEqual(['上一步', '下一步']);
    for (const b of m.buttons) {
      expect(b.height).toBeCloseTo(48, 0);
      expect(b.fontSize).toBe('16px');
      expect(b.width).toBeCloseTo(88, 0);
    }
    await captureEvidence(page, 'mentor-wizard-fixed-card-390x844');
  });

  test('the server HTML holds the site footer for ?mentor-onboarding=true and for the normal editor', async ({
    page,
  }) => {
    await openMentorWizardWithData(page);

    // The same requests without running any script: what the server sent.
    const wizard = await page.request.get(
      `/profile/${USER_ID}/edit?mentor-onboarding=true`
    );
    expect(wizard.ok()).toBe(true);
    const wizardHtml = await wizard.text();
    expect(wizardHtml).toMatch(/<footer[^>]*class="bg-dark/);

    const editor = await page.request.get(`/profile/${USER_ID}/edit`);
    expect(editor.ok()).toBe(true);
    const editorHtml = await editor.text();
    expect(editorHtml).toMatch(/<footer[^>]*class="bg-dark/);
  });
});

test.describe('Mentor onboarding wizard: 離開資料建立 and draft (#1022)', () => {
  test('a header link asks first; 繼續填寫 stays, 離開 follows the link; the draft is kept under the logged-in user and offered again as 繼續上次填寫', async ({
    page,
  }) => {
    await openMentorWizardWithData(page);

    // Step 1 → 2 so the draft holds a field and the step.
    await page
      .getByPlaceholder('https://www.linkedin.com/in/yourname')
      .fill('https://www.linkedin.com/in/test-mentee');
    await clickWizardNext(page);
    await expectWizardStep(page, '基本資料');
    const draftKey = `xtalent:onboarding-draft:v1:${USER_ID}:mentor`;
    await expect
      .poll(
        () =>
          page.evaluate((key) => {
            const raw = window.localStorage.getItem(key);
            return raw ? (JSON.parse(raw) as { step: number }).step : null;
          }, draftKey),
        { timeout: 10_000 }
      )
      .toBe(1);

    const link = page
      .getByRole('banner')
      .getByRole('link', { name: '尋找導師' });
    await expect(link).toBeVisible();
    const href = await link.getAttribute('href');
    expect(href).toBeTruthy();
    const dialog = page.getByRole('dialog', { name: '離開資料建立' });

    await link.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '繼續填寫' }).click();
    await expect(dialog).toBeHidden();
    await expectWizardStep(page, '基本資料');

    await link.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '離開', exact: true }).click();
    await expect(page).not.toHaveURL(/mentor-onboarding=true/, {
      timeout: 20_000,
    });
    await expect(page).toHaveURL(
      new RegExp((href as string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    );

    // Back on the wizard: step 1 offers the draft and restores the step.
    await page.goto(`/profile/${USER_ID}/edit?mentor-onboarding=true`);
    await expectWizardStep(page, '歡迎註冊成為導師');
    const resume = page.getByRole('button', { name: '繼續上次填寫' });
    await expect(resume).toBeVisible();
    await resume.click();
    await expectWizardStep(page, '基本資料');
  });
});
