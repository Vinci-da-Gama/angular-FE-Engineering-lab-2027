import { expect, test } from '@playwright/test';
import { gotoDocuments } from './helpers';

test('the root URL redirects to the document list', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Document Review' })).toBeVisible();
});

test('an unknown path renders the app 404 page and links back', async ({ page }) => {
  await page.goto('/no-such-page');

  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found — FactTrail');

  await page.getByRole('link', { name: 'Go to the document list' }).click();
  await expect(page).toHaveURL(/\/documents$/);
});

test('the document route sets its own title', async ({ page }) => {
  await gotoDocuments(page);

  await expect(page).toHaveTitle('Document Review — FactTrail');
});
