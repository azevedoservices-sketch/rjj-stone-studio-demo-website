import { openPortal, readGiftKey } from "@/cms/gifts";
import { tooMany } from "@/cms/limits";
import { asLang } from "@/lib/giving";
import { cms, ownJson, reply, sender } from "@/lib/request";
import { href } from "@/lib/routes";
import { getSite } from "@/lib/site";

/** Stripe's own page to change or cancel a repeating gift. Works even after the church closes the giving page. */
export async function POST(request: Request) {
  const raw = await ownJson(request);
  if (raw instanceof Response) return raw;
  const mark = typeof raw.chave === "string" ? readGiftKey(raw.chave) : null;
  if (!mark || typeof raw.gift !== "number") return reply(403);
  const lang = asLang(raw.lang);
  try {
    const payload = await cms();
    if (await tooMany(payload, "gerenciar", sender(request.headers), 60, 15)) return reply(429);
    const { origin } = await getSite(lang);
    const url = await openPortal(payload, mark, raw.gift, origin + href(lang, "mine"), lang);
    return url ? reply(200, { url }) : reply(404);
  } catch (e) {
    console.error(`portal failed: ${(e as { code?: string }).code ?? "unknown"}`);
    return reply(502);
  }
}
