import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  use: {
    locale:"pt-BR",
    baseURL: process.env.APP_ORIGIN || "http://localhost:3000",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  timeout: 45000,
});
