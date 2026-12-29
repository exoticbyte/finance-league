import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  timeout: 120_000,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:8000",
    reducedMotion: "reduce",
    timezoneId: "America/New_York",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: "node tools/build.mjs --serve",
    url: "http://localhost:8000",
    reuseExistingServer: !process.env.CI,
  },
});
