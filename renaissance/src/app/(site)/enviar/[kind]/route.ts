import { draftMode } from "next/headers";
import { cms, ownJson, sender } from "@/lib/request";
import { getSite } from "@/lib/site";
import { submit } from "@/cms/submit";

const no = (status: number) => Response.json({ saved: false }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "conexao" && kind !== "oracao") return no(404);
  const data = await ownJson(request, 20_000);
  if (data instanceof Response) return data;
  const { site } = await getSite();
  const form = kind === "conexao" ? site.forms.connect : site.forms.prayer;
  if (!form.works || !(form.visible || (await draftMode()).isEnabled)) return no(503);
  try {
    const { status, body } = await submit(await cms(), kind, data, sender(request.headers), site.retentionDays);
    return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    // The message may quote the record, so only the kind of failure is written down.
    console.error(`submission failed: ${kind}: ${e instanceof Error ? e.name : "unknown"}`);
    return no(500);
  }
}
