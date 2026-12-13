import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// The flows sign in with the development test users and pay with the test-payment button, so they
// run against `npm run dev` with a seeded database (`npm run db:seed`).
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: 'e2e',
  // Tests share one seeded database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000,
  expect: { timeout: 60_000 },
  reporter: [['list']],
  use: {
    baseURL,
    ...devices['Pixel 7'],
    actionTimeout: 60_000,
    navigationTimeout: 120_000,
    trace: 'retain-on-failure',
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
