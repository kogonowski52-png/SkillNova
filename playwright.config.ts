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
        env: { PORT: "3100", KURSAVIO_CATALOG_MODE: "demo" },
        url: baseURL,
        timeout: 60_000,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    { name: "functional", testMatch: "**/site.e2e.ts" },
    { name: "seo", testMatch: "**/stage11-seo.e2e.ts" },
    { name: "privacy", testMatch: "**/stage11-privacy.e2e.ts" },
    { name: "analytics", testMatch: "**/stage11-analytics.e2e.ts" },
    {
      name: "offers",
      testMatch: "**/offers.e2e.ts",
      fullyParallel: false,
      use: {
        trace: "off",
        reducedMotion: "reduce",
        viewport: { width: 1440, height: 970 },
      },
    },
    {
      name: "marketing",
      testMatch: "**/marketing.e2e.ts",
      fullyParallel: false,
      use: {
        trace: "off",
        reducedMotion: "reduce",
        viewport: { width: 1440, height: 960 },
      },
    },
    { name: "gateway", testMatch: "**/gateway.e2e.ts", use: { trace: "off" } },
    {
      name: "finance",
      testMatch: "**/finance.e2e.ts",
      use: { trace: "off", reducedMotion: "reduce" },
    },
    { name: "hotpay", testMatch: "**/hotpay.e2e.ts", use: { trace: "off" } },
    {
      name: "stage8b-screenshots",
      testMatch: "**/stage8b.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "commerce",
      testMatch: "**/commerce.e2e.ts",
      use: { trace: "off" },
    },
    {
      name: "stage8a-screenshots",
      testMatch: "**/stage8a.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "supabase",
      testMatch: [
        "**/supabase.e2e.ts",
        "**/lms.e2e.ts",
        "**/assessment.e2e.ts",
        "**/admin.e2e.ts",
        "**/studio.e2e.ts",
        "**/project-packages.e2e.ts",
      ],
      use: { trace: "off" },
    },
    {
      name: "stage7-screenshots",
      testMatch: "**/stage7.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "stage6-screenshots",
      testMatch: "**/stage6.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "stage5-screenshots",
      testMatch: "**/stage5.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "stage4-screenshots",
      testMatch: "**/stage4.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "stage3-screenshots",
      testMatch: "**/stage3.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "stage2-screenshots",
      testMatch: "**/stage2.capture.ts",
      use: { reducedMotion: "reduce", trace: "off" },
    },
    {
      name: "screenshots",
      testMatch: "**/*.screenshots.ts",
      use: { reducedMotion: "reduce" },
    },
  ],
});
