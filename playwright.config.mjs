import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  webServer: process.env.CANDIDATE_BASE_URL
    ? undefined
    : {
        command: 'npm run serve',
        url: 'http://127.0.0.1:4173/',
        reuseExistingServer: true,
        timeout: 120_000
      }
});
