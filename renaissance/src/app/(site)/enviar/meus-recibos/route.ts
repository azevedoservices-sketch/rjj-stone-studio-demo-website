import { after } from "next/server";
import { sendGiftLink } from "@/cms/ledger";
import { tooMany } from "@/cms/limits";
import { asLang, isEmail, normalEmail } from "@/lib/giving";
import { cms, ownJson, reply, sender } from "@/lib/request";
import { getSite } from "@/lib/site";

/** The answer is the same, and takes the same time, whether or not the address is known. */
export async function POST(request: Request) {
  const raw = await ownJson(request);
  if (raw instanceof Response) return raw;
  const lang = asLang(raw.lang);
  const { site, origin } = await getSite(lang);
  if (!site.giving.works || !site.giving.email) return reply(503);
  const email = normalEmail(typeof raw.email === "string" ? raw.email : "");
  if (!isEmail(email)) return reply(422);
  const payload = await cms();
  if ((await tooMany(payload, "recibos", sender(request.headers), 60, 15)) || (await tooMany(payload, "recibos-para", email, 3, 15))) return reply(429);
  after(() => sendGiftLink(payload, email, lang, origin).catch(() => payload.logger.error("A receipts link could not be sent")));
  return reply(200, { sent: true });
}
