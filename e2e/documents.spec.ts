import { expect, test } from '@playwright/test';
import { fillValidForm, gotoDocuments, uniqueTitle } from './helpers';

test('creates a document using the reactive form', async ({ page }, testInfo) => {
  const title = uniqueTitle('New Legal Contract', testInfo);

  await gotoDocuments(page);
  await page.getByRole('button', { name: 'Add document' }).click();
  await fillValidForm(page, title);
  await page.getByRole('button', { name: 'Create document' }).click();

  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByLabel('Document title', { exact: true })).toBeHidden();
});

// Only the smoke test lives here. The full validation matrix is covered by the unit
// tests in document-form.spec.ts, so it is deliberately not duplicated in the browser.
test('shows validation errors when submitting an empty form', async ({ page }) => {
  await gotoDocuments(page);
  await page.getByRole('button', { name: 'Add document' }).click();
  await page.getByRole('button', { name: 'Create document' }).click();

  await expect(page.getByText('Title is required.')).toBeVisible();
  await expect(page.getByText('Select a document type.')).toBeVisible();
});
