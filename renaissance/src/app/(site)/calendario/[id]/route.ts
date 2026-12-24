import { toIcs } from "@/lib/ics";
import { isLang } from "@/lib/routes";
import { findGathering } from "@/lib/schedule";
import { getSite } from "@/lib/site";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asked = new URL(request.url).searchParams.get("lang") ?? "";
  const { site, now, origin } = await getSite(isLang(asked) ? asked : "pt");
  const gathering = findGathering(site.schedule, id, now);
  if (!gathering) return new Response("Not found", { status: 404 });
  return new Response(toIcs(gathering, origin, now, site.t.visit, site.lang), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="culto-${gathering.date}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
