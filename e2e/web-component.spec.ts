import { expect, test } from '@playwright/test';

test('facttrail-document-badge is registered and uses an open shadow root', async ({ page }) => {
  await page.goto('/documents');

  // Registration is async (it awaits a dynamic import), so wait for the condition
  // rather than for a fixed duration.
  await page.waitForFunction(() => customElements.get('facttrail-document-badge') !== undefined);

  const mode = await page.evaluate(() => {
    const element = document.createElement('facttrail-document-badge');
    element.setAttribute('status', 'Reviewed');
    document.body.append(element);
    return element.shadowRoot?.mode ?? null;
  });
  expect(mode).toBe('open');

  const badge = page.locator('facttrail-document-badge');
  await expect(badge.getByText('Reviewed')).toBeVisible();

  await badge.evaluate((element) => element.setAttribute('status', 'Pending'));
  await expect(badge.getByText('Pending')).toBeVisible();

  await badge.evaluate((element) => element.setAttribute('status', 'nonsense'));
  await expect(badge.getByText('Unknown')).toBeVisible();
});
