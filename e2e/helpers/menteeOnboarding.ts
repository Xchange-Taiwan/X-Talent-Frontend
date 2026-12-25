import { expect, type Page } from '@playwright/test';

import { mockApiRoute } from './route';
import { seedMockAuthSession } from './session';
import { expectWizardStep, WIZARD_TAG_CATALOG } from './wizard';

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

/**
 * Signs in a fresh (not yet onboarded) mentee with a forged session cookie,
 * mocks the option-list APIs and opens `/auth/onboarding` on its first step.
 * Works in the mocked `chromium-onboarding` project: no backend needed.
 */
export async function gotoMenteeOnboarding(page: Page): Promise<void> {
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
  await page.goto('/auth/onboarding');
  await expectWizardStep(page, '個人資料');
  await expectOnboardingAccountLoaded(page);
}

/**
 * The wizard re-mounts when the page learns who is logged in, and its name
 * field is read-only until then (#1067): wait for that before measuring or
 * typing, or the elements are replaced halfway through.
 */
export async function expectOnboardingAccountLoaded(page: Page): Promise<void> {
  await expect(page.getByPlaceholder('請輸入姓名')).toBeEditable();
}
