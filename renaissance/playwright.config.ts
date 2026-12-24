import { defineConfig } from "@playwright/test";

const port = 3100;
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  // Runs the production build. Set PREVIEW_SECRET only for the test server.
  webServer: { command: `npx next start -p ${port}`, port, env: { PREVIEW_SECRET: "e2e-only-secret" }, reuseExistingServer: false },
  projects: [360, 390, 768, 1440].map((width) => ({
    name: String(width),
    use: { viewport: { width, height: { 360: 640, 390: 844, 768: 1024, 1440: 900 }[width]! } },
  })),
});
