import { defineConfig } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: { executablePath },
    trace: "retain-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm start",
        env: { PORT: "3100" },
        url: baseURL,
        timeout: 60_000,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    { name: "functional", testMatch: "**/*.e2e.ts" },
    {
      name: "screenshots",
      testMatch: "**/*.screenshots.ts",
      use: { reducedMotion: "reduce" },
    },
  ],
});
