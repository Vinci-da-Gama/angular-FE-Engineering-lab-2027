import { expect, test } from '@playwright/test';
import { DOCUMENT_BADGE_TAG } from '../apps/web/src/app/elements/document-badge-tag';

test(`${DOCUMENT_BADGE_TAG} is registered and uses an open shadow root`, async ({ page }) => {
  await page.goto('/documents');

  // Registration is async (it awaits a dynamic import), so wait for the condition
  // rather than for a fixed duration.
  await page.waitForFunction((tag) => customElements.get(tag) !== undefined, DOCUMENT_BADGE_TAG);

  const mode = await page.evaluate((tag) => {
    const element = document.createElement(tag);
    element.setAttribute('status', 'Reviewed');
    document.body.append(element);
    return element.shadowRoot?.mode ?? null;
  }, DOCUMENT_BADGE_TAG);
  expect(mode).toBe('open');

  const badge = page.locator(DOCUMENT_BADGE_TAG);
  await expect(badge.getByText('Reviewed')).toBeVisible();

  await badge.evaluate((element) => element.setAttribute('status', 'Pending'));
  await expect(badge.getByText('Pending')).toBeVisible();

  await badge.evaluate((element) => element.setAttribute('status', 'nonsense'));
  await expect(badge.getByText('Unknown')).toBeVisible();
});
