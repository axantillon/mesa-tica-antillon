import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 2,
  timeout: 35_000,
  use: { browserName: "chromium", headless: true, trace: "off", screenshot: "off", video: "off" },
  reporter: "line",
});
