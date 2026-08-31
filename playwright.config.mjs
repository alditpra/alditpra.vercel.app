import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { normalizeBasePath } from "./src/lib/utils/deployment.js";

const localChromium = process.env.PLAYWRIGHT_EXECUTABLE_PATH
  || (existsSync("/tmp/orbit-chromium") ? "/tmp/orbit-chromium" : undefined);
const basePath = normalizeBasePath(process.env.BASE_PATH);
const testSiteUrl = `http://127.0.0.1:4173${basePath}/`;
const staticOutput = `.vercel/output/static${basePath}`;
const webServerCommand = process.env.PLAYWRIGHT_SKIP_BUILD
  ? `node tools/serve-test-build.mjs ${staticOutput} 4173`
  : `npm run build && node tools/serve-test-build.mjs ${staticOutput} 4173`;

if (localChromium) {
  process.env.FONTCONFIG_FILE ||= "/tmp/fonts.conf";
  process.env.XDG_CACHE_HOME ||= "/tmp/orbit-browser-cache";
  process.env.LD_LIBRARY_PATH ||= "/tmp";
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: testSiteUrl,
    trace: "retain-on-failure"
  },
  webServer: {
    command: webServerCommand,
    url: testSiteUrl,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: localChromium
          ? {
              executablePath: localChromium,
              args: ["--no-sandbox", "--disable-dev-shm-usage"]
            }
          : {}
      }
    }
  ]
});
