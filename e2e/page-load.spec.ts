import { expect, test } from '@playwright/test';

test('renders the page shell, the list and produces no console errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });

  await page.goto('/documents');

  await expect(page.getByRole('heading', { level: 1, name: 'Document Review' })).toBeVisible();
  await expect(page.getByText('FactTrail')).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Documents' }).getByRole('listitem').first(),
  ).toBeVisible();

  expect(problems).toEqual([]);
});
