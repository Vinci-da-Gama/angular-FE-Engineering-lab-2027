import { expect, test } from '@playwright/test';
import { axeViolations, gotoDocuments } from './helpers';

// These tests are tagged @axe and only run in the chromium project (see
// playwright.config.ts). axe inspects the DOM and computed styles, so repeating the
// scan in three engines adds little and costs a lot of time.

test('document list has no WCAG 2.2 AA violations @axe', async ({ page }) => {
  await page.goto('/documents');
  await expect(
    page.getByRole('list', { name: 'Documents' }).getByRole('listitem').first(),
  ).toBeVisible();

  expect(await axeViolations(page)).toEqual([]);
});

test('open document form has no WCAG 2.2 AA violations @axe', async ({ page }) => {
  await page.goto('/documents');
  await page.getByRole('button', { name: 'Add document' }).click();
  await expect(page.getByLabel('Document title', { exact: true })).toBeVisible();

  expect(await axeViolations(page)).toEqual([]);
});

test('form validation errors have no WCAG 2.2 AA violations @axe', async ({ page }) => {
  await page.goto('/documents');
  await page.getByRole('button', { name: 'Add document' }).click();
  await page.getByRole('button', { name: 'Create document' }).click();
  await expect(page.getByText('Title is required.')).toBeVisible();

  expect(await axeViolations(page)).toEqual([]);
});

test('no-match state has no WCAG 2.2 AA violations @axe', async ({ page }) => {
  await gotoDocuments(page);
  await expect(
    page.getByRole('list', { name: 'Documents' }).getByRole('listitem').first(),
  ).toBeVisible();
  await page.getByLabel('Search documents', { exact: true }).fill('zzzz-no-match');
  await expect(page.getByText('No documents match your search.')).toBeVisible();

  expect(await axeViolations(page)).toEqual([]);
});

test('mobile list and form have no WCAG 2.2 AA violations @axe', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/documents');
  await expect(
    page.getByRole('list', { name: 'Documents' }).getByRole('listitem').first(),
  ).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);

  await page.getByRole('button', { name: 'Add document' }).click();
  await expect(page.getByLabel('Document title', { exact: true })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});
