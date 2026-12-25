import { checkoutParams, openCheckout } from "@/cms/gifts";
import { tooMany } from "@/cms/limits";
import { asLang, checkGift, cleanGift } from "@/lib/giving";
import { cms, ownJson, reply, sender } from "@/lib/request";
import { getSite } from "@/lib/site";

/** Opens Stripe's page. Nothing is written down here: a gift exists only after Stripe says it was paid. */
export async function POST(request: Request) {
  const raw = await ownJson(request);
  if (raw instanceof Response) return raw;
  const lang = asLang(raw.lang);
  const { site, origin } = await getSite(lang);
  const g = site.giving;
  if (!g.works) return reply(503);
  if (typeof raw.key !== "string" || !/^[0-9a-f-]{36}$/.test(raw.key) || raw.site) return reply(400);
  const v = cleanGift(raw);
  const problems = checkGift(v, g.funds);
  if (Object.keys(problems).length) return reply(422, { problems });
  try {
    // High on purpose: on a Sunday, the whole church shares one Wi-Fi address. Stripe guards against stolen cards.
    if (await tooMany(await cms(), "oferta", sender(request.headers), 200, 15)) return reply(429);
    const fund = g.funds.find((f) => f.id === v.fund)!;
    return reply(200, { url: await openCheckout(checkoutParams(v, fund, { percent: g.feePercent, fixed: g.feeFixed, label: site.t.give.feesLine }, lang, origin), raw.key) });
  } catch (e) {
    const code = (e as { code?: string }).code ?? (e instanceof Error ? e.name : "unknown");
    console.error(`checkout failed: ${code}`);
    return reply(502);
  }
}
