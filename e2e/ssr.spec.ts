import { expect, test } from '@playwright/test';
import { awaitAppReady } from './helpers';

test.describe('server rendered list', () => {
  test.use({ javaScriptEnabled: false });

  test('documents are present in the server HTML', async ({ page }) => {
    await page.goto('/documents');
    const items = page.getByRole('list', { name: 'Documents' }).getByRole('listitem');
    expect(await items.count()).toBeGreaterThan(0);
  });
});

test('hydrates without errors and keeps client interactions working', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && /NG05/.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));

  await page.goto('/documents');
  await awaitAppReady(page);
  const items = page.getByRole('list', { name: 'Documents' }).getByRole('listitem');
  await expect(items.first()).toBeVisible();

  await page.getByLabel('Search documents', { exact: true }).fill('zzzz-no-match');
  await expect(page.getByText('No documents match your search.')).toBeVisible();

  await page.getByRole('button', { name: 'Add document' }).click();
  await expect(page.getByLabel('Document title', { exact: true })).toBeVisible();

  expect(problems).toEqual([]);
});
