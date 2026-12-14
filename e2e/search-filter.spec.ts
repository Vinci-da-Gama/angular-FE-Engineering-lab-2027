import { expect, test } from '@playwright/test';
import { gotoDocuments } from './helpers';

// These tests never rely on seed titles or on the total number of documents,
// because other tests create documents in the shared mock API while running.

test('search narrows the list to matching titles', async ({ page }) => {
  await gotoDocuments(page);

  const list = page.getByRole('list', { name: 'Documents' });
  const firstCard = list.getByRole('listitem').first();
  await expect(firstCard).toBeVisible();

  const firstTitle = (await firstCard.locator('h3').textContent())?.trim() ?? '';
  const keyword = firstTitle.split(' ')[0];
  expect(keyword.length).toBeGreaterThan(0);

  await page.getByLabel('Search documents', { exact: true }).fill(keyword);

  await expect
    .poll(async () => {
      const titles = await list.locator('h3').allTextContents();
      if (titles.length === 0) {
        return false;
      }
      return titles.every((title) => title.toLowerCase().includes(keyword.toLowerCase()));
    })
    .toBe(true);
});

test('shows the no-match state and Clear filters restores the list', async ({ page }) => {
  await gotoDocuments(page);

  const list = page.getByRole('list', { name: 'Documents' });
  await expect(list.getByRole('listitem').first()).toBeVisible();

  await page.getByLabel('Search documents', { exact: true }).fill('zzzz-no-match');
  await expect(page.getByText('No documents match your search.')).toBeVisible();

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(list.getByRole('listitem').first()).toBeVisible();
});

test('type filter excludes other types and All restores everything', async ({ page }) => {
  await gotoDocuments(page);

  const list = page.getByRole('list', { name: 'Documents' });
  await expect(list.getByRole('listitem').first()).toBeVisible();

  const typeFilter = page.getByLabel('Filter by type', { exact: true });

  await typeFilter.selectOption('Contract');
  await expect(list.locator('app-document-card', { hasText: 'Medical' })).toHaveCount(0);
  await expect(list.getByRole('listitem').first()).toBeVisible();

  await typeFilter.selectOption('All');
  await expect(list.getByRole('listitem').first()).toBeVisible();
});
