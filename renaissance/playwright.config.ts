import { defineConfig } from "@playwright/test";

const next = "node node_modules/next/dist/bin/next start -p";
const db = process.env.E2E_DATABASE_URI;
const withDb = { DATABASE_URI: db ?? "", PAYLOAD_SECRET: "e2e-only-payload-secret-0123456789", DATA_KEY: "e2e-only-data-key-0123456789-012345", MEDIA_DIR: "/tmp/renaissance-e2e-media", CRON_SECRET: "e2e-cron", PREVIEW_SECRET: "e2e-only-secret", ALLOW_HTTP: "1", SITE_URL: "http://localhost:3101", STRIPE_SECRET_KEY: "sk_test_fake", STRIPE_WEBHOOK_SECRET: "whsec_fake", STRIPE_TEST_SERVER: "http://127.0.0.1:3199" };
const size = (width: number) => ({ viewport: { width, height: { 360: 640, 390: 844, 768: 1024, 1024: 768, 1440: 900, 1920: 1080 }[width]! } });

/** Both servers run the production build: one from the content file, one with a real database. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  reporter: "line",
  webServer: [
    { command: `${next} 3100`, port: 3100, env: { PREVIEW_SECRET: "e2e-only-secret", DATABASE_URI: "", SITE_URL: "" }, reuseExistingServer: false },
    ...(db ? [{ command: "npx tsx tests/e2e/stripe-server.ts", url: "http://127.0.0.1:3199/ready", env: { STRIPE_FAKE_NOTIFY: "http://localhost:3101/stripe/aviso" }, reuseExistingServer: false }, { command: `npx payload run tests/e2e/prepare.ts && ${next} 3101`, port: 3101, env: withDb, reuseExistingServer: false }] : []),
  ],
  projects: [
    ...[360, 390, 768, 1024, 1440, 1920].map((w) => ({ name: String(w), testMatch: /layout\.spec/, use: { baseURL: "http://localhost:3100", ...size(w) } })),
    { name: "phone", testMatch: /site\.spec/, use: { baseURL: "http://localhost:3100", ...size(390) } },
    { name: "desktop", testMatch: /site\.spec/, use: { baseURL: "http://localhost:3100", ...size(1440) } },
    ...(db ? [{ name: "database", testMatch: /(database|giving|hunt)\.spec/, use: { baseURL: "http://localhost:3101", ...size(390) } }] : []),
  ],
});
