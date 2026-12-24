import { draftMode } from "next/headers";
import { getSite } from "@/lib/site";
import { submit } from "@/cms/submit";

const no = (status: number) => Response.json({ saved: false }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "conexao" && kind !== "oracao") return no(404);
  // Only this site's own pages may send. Combined with JSON only, no other site can post for a visitor.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host") || !request.headers.get("content-type")?.startsWith("application/json")) return no(403);
  const { site } = await getSite();
  const form = kind === "conexao" ? site.forms.connect : site.forms.prayer;
  if (!form.works || !(form.visible || (await draftMode()).isEnabled)) return no(503);
  const text = await request.text();
  if (text.length > 20_000) return no(413);
  let data: unknown;
  try { data = JSON.parse(text); } catch { return no(400); }
  if (!data || typeof data !== "object") return no(400);
  try {
    const [{ getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
    // The last entry is written by our own host. Earlier ones can be made up by the sender.
    const who = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
    const { status, body } = await submit(await getPayload({ config }), kind, data as Record<string, unknown>, who, site.retentionDays);
    return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    // The message may quote the record, so only the kind of failure is written down.
    console.error(`submission failed: ${kind}: ${e instanceof Error ? e.name : "unknown"}`);
    return no(500);
  }
}
