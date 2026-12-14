import type { Page } from '@playwright/test';

/** Geometry of the onboarding page chrome and card, in viewport pixels. */
export interface OnboardingLayoutMeasurement {
  innerHeight: number;
  pageScrollHeight: number;
  headerBottom: number;
  cardTop: number;
  cardBottom: number;
  cardHeight: number;
  footerTop: number | null;
  /** Gap between header and card, and between card and the footer. */
  gapAbove: number;
  gapBelow: number;
  actions: {
    top: number;
    left: number;
    right: number;
    borderTopWidth: string;
    borderTopStyle: string;
  };
  buttons: Array<{
    text: string;
    left: number;
    right: number;
    width: number;
    height: number;
    fontSize: string;
  }>;
  hasOnboardingFooter: boolean;
  hasSiteFooter: boolean;
}

/** Measures the onboarding card, its button row and the page footer (#1020). */
export async function measureOnboardingLayout(
  page: Page
): Promise<OnboardingLayoutMeasurement> {
  return page.evaluate(() => {
    const rect = (el: Element | null) => el?.getBoundingClientRect() ?? null;
    const header = rect(document.querySelector('header'));
    const card = rect(
      document.querySelector('[data-testid="step-form-card"]')
    )!;
    const slim = document.querySelector('[data-testid="onboarding-footer"]');
    const footer = rect(slim);
    const actionsEl = document.querySelector(
      '[data-testid="step-form-actions"]'
    )!;
    const actions = actionsEl.getBoundingClientRect();
    const actionStyle = getComputedStyle(actionsEl);
    const siteFooter = Array.from(document.querySelectorAll('footer')).some(
      (f) => (f.textContent ?? '').includes('隱私權政策')
    );
    return {
      innerHeight: window.innerHeight,
      pageScrollHeight: document.documentElement.scrollHeight,
      headerBottom: header?.bottom ?? 0,
      cardTop: card.top,
      cardBottom: card.bottom,
      cardHeight: card.height,
      footerTop: footer?.top ?? null,
      gapAbove: card.top - (header?.bottom ?? 0),
      gapBelow: (footer?.top ?? window.innerHeight) - card.bottom,
      actions: {
        top: actions.top,
        left: actions.left,
        right: actions.right,
        borderTopWidth: actionStyle.borderTopWidth,
        borderTopStyle: actionStyle.borderTopStyle,
      },
      buttons: Array.from(actionsEl.querySelectorAll('button')).map((b) => {
        const r = b.getBoundingClientRect();
        return {
          text: (b.textContent ?? '').trim(),
          left: r.left,
          right: r.right,
          width: r.width,
          height: r.height,
          fontSize: getComputedStyle(b).fontSize,
        };
      }),
      hasOnboardingFooter: slim !== null,
      hasSiteFooter: siteFooter,
    };
  });
}
