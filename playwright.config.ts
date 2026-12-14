import { defineConfig, devices } from '@playwright/test';

// The e2e suite talks to the dev server and the mock API on the same ports the README
// documents. They are overridable so a busy port is an env var, not a code edit.
const DEV_ORIGIN = process.env['E2E_DEV_ORIGIN'] ?? 'http://localhost:3600';
const API_ORIGIN = process.env['E2E_API_ORIGIN'] ?? 'http://localhost:3700';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // One worker on CI: the three browser engines share a single in-memory mock API,
  // so serialising them stops concurrent document creation from interfering.
  workers: process.env['CI'] ? 1 : undefined,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: DEV_ORIGIN,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // axe inspects the DOM and computed styles; running it once is enough and keeps
    // the cross-browser runs fast. Excluded here via the @axe tag in test titles.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grepInvert: /@axe/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grepInvert: /@axe/ },
  ],
  webServer: [
    {
      command: 'pnpm mock:api',
      url: `${API_ORIGIN}/api/documents`,
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
    {
      command: 'pnpm dev',
      url: `${DEV_ORIGIN}/documents`,
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
  ],
});
