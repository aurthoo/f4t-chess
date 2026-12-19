import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  use: {
    baseURL: 'http://localhost:6969',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'python3 -m http.server 6969 --bind 127.0.0.1',
    url: 'http://localhost:6969',
    reuseExistingServer: !process.env.CI,
    timeout: 10000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
