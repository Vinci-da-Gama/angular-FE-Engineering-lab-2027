import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('creates a document using the reactive form', async ({ page }) => {
  const title = `New Legal Contract ${Date.now()}`;
  await page.goto('/documents');
  await page.getByRole('button', { name: 'Add document' }).click();
  await page.getByLabel('Document title', { exact: true }).fill(title);
  await page.getByLabel('Document type', { exact: true }).selectOption('Contract');
  await page.getByLabel('Document date', { exact: true }).fill('2026-12-14');
  await page.getByLabel('Status', { exact: true }).selectOption('Pending');
  await page.getByRole('button', { name: 'Create document' }).click();

  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByLabel('Document title', { exact: true })).toBeHidden();
});

test('shows validation errors when submitting an empty form', async ({ page }) => {
  await page.goto('/documents');
  await page.getByRole('button', { name: 'Add document' }).click();
  await page.getByRole('button', { name: 'Create document' }).click();
  await expect(page.getByText('Title is required.')).toBeVisible();
  await expect(page.getByText('Select a document type.')).toBeVisible();
});

test('document form has no detectable accessibility violations', async ({ page }) => {
  await page.goto('/documents');
  await page.getByRole('button', { name: 'Add document' }).click();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
