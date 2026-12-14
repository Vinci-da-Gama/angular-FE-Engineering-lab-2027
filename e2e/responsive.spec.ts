import { expect, test } from '@playwright/test';
import { gotoDocuments } from './helpers';

const viewports = [
  { name: 'desktop-1440', width: 1440, height: 900, columns: 3 },
  { name: 'desktop-1024', width: 1024, height: 768, columns: 3 },
  { name: 'tablet-768', width: 768, height: 1024, columns: 2 },
  { name: 'mobile-390', width: 390, height: 844, columns: 1 },
];

for (const vp of viewports) {
  test(`layout at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await gotoDocuments(page);

    const list = page.getByRole('list', { name: 'Documents' });
    await expect(list.getByRole('listitem').first()).toBeVisible();

    const columns = await list.evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
    );
    expect(columns).toBe(vp.columns);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
}

test('form is usable on mobile without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocuments(page);
  await page.getByRole('button', { name: 'Add document' }).click();

  const title = `Mobile Contract ${Date.now()}`;
  await page.getByLabel('Document title', { exact: true }).fill(title);
  await page.getByLabel('Document type', { exact: true }).selectOption('Contract');
  await page.getByLabel('Document date', { exact: true }).fill('2026-12-14');
  await page.getByLabel('Status', { exact: true }).selectOption('Pending');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

  await page.getByRole('button', { name: 'Create document' }).click();
  await expect(page.getByText(title)).toBeVisible();
});
