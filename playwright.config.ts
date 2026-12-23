import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/ui",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:1421",
    channel: "chrome",
    viewport: { width: 1180, height: 800 },
  },
  globalSetup: './tests/ui/server.ts',
  reporter: "list",
});
