// Browser suites: the solver bot, accessibility and performance budgets, on a desktop and a phone viewport.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } };
const launchOptions = { executablePath: process.env.CHROMIUM_PATH || undefined };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0, // flakiness should be fixed, not retried away
  // qa-report/ becomes the QA dashboard (npm run qa:dashboard): its summary page, results.json and the full Playwright report
  reporter: [process.env.CI ? ['github'] : ['list'], ['html', { outputFolder: 'qa-report/playwright', open: 'never' }], ['json', { outputFile: 'qa-report/results.json' }]],
  use: { baseURL: `http://127.0.0.1:${PORT}/`, trace: 'off', screenshot: 'only-on-failure' },
  webServer: { command: `node tests/helpers/serve.cjs ${PORT}`, url: `http://127.0.0.1:${PORT}/`, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', testIgnore: /perf\.spec/, use: { ...desktop, launchOptions } },
    { name: 'mobile', testIgnore: /perf\.spec/, use: { ...devices['Pixel 7'], launchOptions } },
    // timings are only meaningful on an idle machine: after the other suites, one test at a time (serial in the file)
    { name: 'perf', testMatch: /perf\.spec/, dependencies: ['desktop', 'mobile'], use: { ...desktop, launchOptions } }
  ]
});
