import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { nodemailerAdapter } from "@payloadcms/email-nodemailer";
import { pt } from "@payloadcms/translations/languages/pt";
import nodemailer from "nodemailer";
import { buildConfig } from "payload";
import sharp from "sharp";
import { collections } from "./cms/collections";
import { globals } from "./cms/globals";

const dir = path.dirname(fileURLToPath(import.meta.url));
const { DATABASE_URI, PAYLOAD_SECRET, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

export default buildConfig({
  secret: PAYLOAD_SECRET ?? "",
  db: postgresAdapter({ pool: { connectionString: DATABASE_URI }, migrationDir: path.resolve(dir, "migrations"), push: false }),
  sharp,
  collections,
  globals,
  // fallback must stay on: without it, a save that names no language drops the text.
  localization: { locales: [{ code: "pt", label: "Português" }, { code: "en", label: "Inglês" }, { code: "es", label: "Espanhol" }], defaultLocale: "pt", fallback: true },
  i18n: { supportedLanguages: { pt }, fallbackLanguage: "pt" },
  graphQL: { disable: true },
  telemetry: false,
  // Without SMTP settings nothing is sent, and the notice waits in the queue.
  ...(SMTP_HOST ? { email: nodemailerAdapter({ defaultFromAddress: SMTP_FROM ?? "", defaultFromName: "Renaissance Church", skipVerify: true, transport: nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT ?? 587), connectionTimeout: 8000, ...(SMTP_USER ? { auth: { user: SMTP_USER, pass: SMTP_PASS } } : {}) }) }) } : {}),
  upload: { limits: { fileSize: 15_000_000 } },
  admin: {
    user: "users",
    avatar: "default", // gravatar.com would receive a mark of every staff email
    importMap: { baseDir: dir },
    meta: { titleSuffix: " | Renaissance Church", robots: "noindex, nofollow" },
    components: { beforeDashboard: ["/cms/admin/Dashboard#Dashboard"], graphics: { Logo: "/cms/admin/Logo#Logo", Icon: "/cms/admin/Logo#Icon" } },
  },
  typescript: { outputFile: path.resolve(dir, "payload-types.ts") },
});
