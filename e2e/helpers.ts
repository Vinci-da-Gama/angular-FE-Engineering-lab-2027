import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';

/** WCAG 2.2 AA rule set. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Browser runs share one in-memory mock API and execute in parallel, so created
 * documents need a globally unique title and assertions must never rely on totals.
 */
export function uniqueTitle(prefix: string, testInfo: TestInfo): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${prefix} ${testInfo.project.name} ${Date.now()} ${suffix}`;
}

export async function axeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations;
}

/**
 * `/documents` is server rendered, so its inputs exist in the HTML before Angular binds
 * them. Typing into them earlier is lost when hydration re-applies the bound value.
 * The badge custom element is registered from a browser-only app initializer, so waiting
 * for it proves the client application has bootstrapped and is safe to drive.
 */
export async function awaitAppReady(page: Page): Promise<void> {
  await page.waitForFunction(() => customElements.get('facttrail-document-badge') !== undefined);
}

/** Navigate to /documents and wait until the hydrated client app is driving the page. */
export async function gotoDocuments(page: Page): Promise<void> {
  await page.goto('/documents');
  await awaitAppReady(page);
}

export async function fillValidForm(page: Page, title: string): Promise<void> {
  await page.getByLabel('Document title', { exact: true }).fill(title);
  await page.getByLabel('Document type', { exact: true }).selectOption('Contract');
  await page.getByLabel('Document date', { exact: true }).fill('2026-12-14');
  await page.getByLabel('Status', { exact: true }).selectOption('Pending');
}
