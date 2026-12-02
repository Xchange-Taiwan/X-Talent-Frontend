import type { Locator, Page } from '@playwright/test';

/**
 * The profile editor (`/profile/:id/edit`) has 取消 / 儲存變更 twice: in the
 * page header and in the bottom save bar that slides in once the header has
 * scrolled away (#1007). The hidden bar is `aria-hidden`, but while it is
 * visible a page-wide `getByRole('button', { name: '儲存' })` matches both
 * and fails strict mode. These helpers scope the lookup to whichever set of
 * actions the user can see.
 */
export async function getEditActions(page: Page): Promise<Locator> {
  const saveBar = page.getByTestId('edit-save-bar');
  const barVisible =
    (await saveBar.count()) > 0 &&
    (await saveBar.getAttribute('data-visible')) === 'true';
  return barVisible ? saveBar : page.getByTestId('edit-page-header');
}

export async function clickEditSave(page: Page): Promise<void> {
  const actions = await getEditActions(page);
  await actions.getByRole('button', { name: /^儲存/ }).click();
}

export async function clickEditCancel(page: Page): Promise<void> {
  const actions = await getEditActions(page);
  await actions.getByRole('button', { name: '取消' }).click();
}
