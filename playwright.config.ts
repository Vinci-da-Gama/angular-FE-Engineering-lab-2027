import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3600' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'pnpm mock:api',
      url: 'http://localhost:3700/api/documents',
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: 'pnpm dev',
      url: 'http://localhost:3600/documents',
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
