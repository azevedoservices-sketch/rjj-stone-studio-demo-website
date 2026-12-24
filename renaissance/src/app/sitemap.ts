import type { MetadataRoute } from "next";
import { capabilities, loadChurch } from "@/cms/load";
import { openPages } from "@/components/Shell";
import { resolveChurch } from "@/lib/facts";
import { href, LOCALE, type RouteKey } from "@/lib/routes";

export const dynamic = "force-dynamic";
/** Always the public view, whoever asks. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.SITE_URL;
  if (!origin) return [];
  const site = resolveChurch(await loadChurch(), "public", "pt", new Date(), capabilities());
  const pages: [RouteKey, string?][] = [
    ["home"], ...openPages(site).filter((k) => k !== "arrival").map((k): [RouteKey] => [k]),
    ...site.messages.map((m): [RouteKey, string] => ["messages", m.slug]), ...site.events.map((e): [RouteKey, string] => ["events", e.slug]),
  ];
  return pages.flatMap(([key, item]) => site.languages.map((l) => ({
    url: origin + href(l, key, item),
    alternates: { languages: Object.fromEntries(site.languages.map((x) => [LOCALE[x], origin + href(x, key, item)])) },
  })));
}
