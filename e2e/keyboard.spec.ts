import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { fillValidForm, gotoDocuments, uniqueTitle } from './helpers';

/**
 * `input[type="date"]` owns several focusable internal segments (day/month/year and the
 * calendar picker button), and the exact count differs per engine. Tab through a bounded
 * number of stops instead of assuming a single stop per control; the order itself is
 * still asserted by the caller.
 */
async function pressTabUntilFocused(page: Page, target: Locator, maxPresses = 8): Promise<void> {
  for (let press = 0; press < maxPresses; press++) {
    const isFocused = await target
      .evaluate((el) => el === el.ownerDocument.activeElement)
      .catch(() => false);
    if (isFocused) {
      return;
    }
    await page.keyboard.press('Tab');
  }
}

test('opens the form with Enter on the Add document button', async ({ page }) => {
  await gotoDocuments(page);

  const addButton = page.getByRole('button', { name: 'Add document' });
  await addButton.focus();
  await expect(addButton).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Document title', { exact: true })).toBeVisible();
});

test('tab order follows the form fields', async ({ page }) => {
  await gotoDocuments(page);
  await page.getByRole('button', { name: 'Add document' }).click();

  const title = page.getByLabel('Document title', { exact: true });
  await title.focus();
  await expect(title).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Document type', { exact: true })).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Document date', { exact: true })).toBeFocused();

  await pressTabUntilFocused(page, page.getByLabel('Status', { exact: true }));
  await expect(page.getByLabel('Status', { exact: true })).toBeFocused();
});

test('tab order reaches the submit button', async ({ page, browserName }) => {
  // macOS WebKit does not give buttons a tab stop unless "Full Keyboard Access" is
  // enabled in System Settings, so Tab moves past "Create document". This is a documented
  // platform behaviour, not an application defect: the button is still reachable with
  // Enter/Space once focused and the other engines are asserted below.
  test.fixme(browserName === 'webkit', 'macOS WebKit skips buttons in the Tab order');

  await gotoDocuments(page);
  await page.getByRole('button', { name: 'Add document' }).click();

  await page.getByLabel('Document title', { exact: true }).focus();
  await pressTabUntilFocused(page, page.getByRole('button', { name: 'Create document' }));
  await expect(page.getByRole('button', { name: 'Create document' })).toBeFocused();
});

test('submitting an empty form shows errors and keeps focus on the first invalid control', async ({
  page,
}) => {
  await gotoDocuments(page);
  await page.getByRole('button', { name: 'Add document' }).click();

  const title = page.getByLabel('Document title', { exact: true });
  await title.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByText('Title is required.')).toBeVisible();
  await expect(title).toBeFocused();
});

test('returns focus to the Add document button after a successful submit', async ({
  page,
}, testInfo) => {
  const title = uniqueTitle('Keyboard Contract', testInfo);

  await gotoDocuments(page);
  const addButton = page.getByRole('button', { name: 'Add document' });
  await addButton.click();
  await fillValidForm(page, title);
  await page.getByRole('button', { name: 'Create document' }).click();

  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByLabel('Document title', { exact: true })).toBeHidden();
  await expect(addButton).toBeFocused();
});

test('the skip link is the first tab stop and moves focus into main', async ({
  page,
  browserName,
}) => {
  // Same macOS WebKit behaviour as the button Tab-order test below: Tab skips links too
  // unless "Press Tab to highlight each item on a webpage" is enabled. Chromium and
  // Firefox assert the real keyboard order.
  test.fixme(browserName === 'webkit', 'macOS WebKit skips links in the Tab order');

  await gotoDocuments(page);

  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skipLink).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});
