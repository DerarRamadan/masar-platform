import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    locale: 'ar-LY',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'desktop-1440',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile-390',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: [
    {
      command: 'bun run server/index.ts',
      url: 'http://127.0.0.1:3010/api/health',
      reuseExistingServer: true,
      timeout: 60000,
    },
    {
      command: 'bun run preview',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: true,
      timeout: 60000,
    },
  ],
});
