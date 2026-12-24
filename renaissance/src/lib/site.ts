import "server-only";
import { draftMode, headers } from "next/headers";
import { church } from "@/content/church";
import { resolveChurch } from "./facts";

/** Everything a page needs, already limited to what this visitor may see. */
export async function getSite() {
  const { isEnabled } = await draftMode();
  const h = await headers();
  const host = h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return {
    site: resolveChurch(church, isEnabled ? "preview" : "public"),
    now: new Date(),
    origin: process.env.SITE_URL || `${proto}://${host}`,
  };
}
