import { toIcs } from "@/lib/ics";
import { findGathering } from "@/lib/schedule";
import { getSite } from "@/lib/site";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { site, now, origin } = await getSite();
  const gathering = findGathering(site.schedule, id, now);
  if (!gathering) return new Response("Not found", { status: 404 });
  return new Response(toIcs(gathering, origin, now), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="culto-${gathering.date}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
