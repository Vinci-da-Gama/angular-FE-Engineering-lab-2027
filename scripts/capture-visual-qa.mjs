/**
 * Captures the visual QA screenshot set: 4 widths × 3 states.
 *
 * Usage:
 *   pnpm mock:api
 *   pnpm dev
 *   node scripts/capture-visual-qa.mjs
 *
 * Output goes to visual-qa/, which is git-ignored. No fixed delays: every step waits for
 * a condition. Uses only @playwright/test, which is already a dev dependency.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const WIDTHS = [1440, 1024, 768, 390];
const URL = process.env['VQA_URL'] ?? 'http://localhost:3600/documents';
const OUT_DIR = 'visual-qa';

await mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch();

for (const width of WIDTHS) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(URL);

  // With SSR the markup exists before Angular binds it; wait for the hydrated app.
  await page.waitForFunction(() => customElements.get('facttrail-document-badge') !== undefined);

  const list = page.getByRole('list', { name: 'Documents' });
  await list.getByRole('listitem').first().waitFor();
  await page.screenshot({ path: `${OUT_DIR}/${width}-list.png`, fullPage: true });

  await page.getByRole('button', { name: 'Add document' }).click();
  await page.getByLabel('Document title', { exact: true }).waitFor();
  await page.screenshot({ path: `${OUT_DIR}/${width}-form.png`, fullPage: true });

  await page.getByRole('button', { name: 'Create document' }).click();
  await page.getByText('Title is required.').waitFor();
  await page.screenshot({ path: `${OUT_DIR}/${width}-form-errors.png`, fullPage: true });

  await page.close();
  console.log(`captured ${width}`);
}

await browser.close();
console.log(`done -> ${OUT_DIR}/`);
