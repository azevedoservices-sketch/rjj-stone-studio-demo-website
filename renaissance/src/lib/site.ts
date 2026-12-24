import "server-only";
import { draftMode, headers } from "next/headers";
import { capabilities, loadChurch } from "@/cms/load";
import { resolveChurch } from "./facts";
import type { Lang } from "./routes";

/** Everything a page needs, already limited to what this visitor may see. */
export async function getSite(lang: Lang = "pt") {
  const [{ isEnabled }, h, church] = await Promise.all([draftMode(), headers(), loadChurch()]);
  const host = h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  const now = new Date();
  return {
    site: resolveChurch(church, isEnabled ? "preview" : "public", lang, now, capabilities()),
    now,
    origin: process.env.SITE_URL || `${proto}://${host}`,
  };
}
