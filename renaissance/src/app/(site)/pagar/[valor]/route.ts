import { checkoutParams, openCheckout } from "@/cms/gifts";
import { tooMany } from "@/cms/limits";
import { asLang, checkGift, cleanGift, toCents } from "@/lib/giving";
import { cms, sender } from "@/lib/request";
import { href } from "@/lib/routes";
import { getSite } from "@/lib/site";

/**
 * A link that can be shared, such as /pagar/50: it goes straight to Stripe's page with the amount ready, where one tap opens Apple Pay.
 * No website may open Apple Pay by itself; Apple asks for that tap. Options: ?destino=oferta&ritmo=month&taxa=1&lang=es
 * Anything that is not right goes to the giving page, never to an error.
 */
export async function GET(request: Request, { params }: { params: Promise<{ valor: string }> }) {
  const q = new URL(request.url).searchParams, lang = asLang(q.get("lang"));
  const amount = toCents((await params).valor) ?? 0;
  const go = (to: string) => new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
  const page = href(lang, "give") + (amount && amount % 100 === 0 ? `?valor=${amount / 100}` : "");
  // Browsers and chat apps open links ahead of time to show a preview. That must not start a payment page.
  if (request.method !== "GET" || /prefetch|prerender/.test(`${request.headers.get("sec-purpose")} ${request.headers.get("purpose")}`)) return go(page);
  const { site, origin } = await getSite(lang);
  const g = site.giving;
  if (!g.works) return go(g.visible ? page : href(lang, "home"));
  const fund = g.funds.find((f) => f.id === (q.get("destino") ?? g.funds[0]?.id));
  const v = cleanGift({ fund: fund?.id, amount, rhythm: q.get("ritmo") ?? "once", fees: q.get("taxa") === "1" });
  const { name: _n, email: _e, ...problems } = checkGift(v, g.funds);
  if (!fund || Object.keys(problems).length) return go(page);
  try {
    if (await tooMany(await cms(), "oferta", sender(request.headers), 200, 15)) return go(page);
    return go(await openCheckout(checkoutParams(v, fund, { percent: g.feePercent, fixed: g.feeFixed, label: site.t.give.feesLine }, lang, origin), crypto.randomUUID()));
  } catch (e) {
    console.error(`direct checkout failed: ${(e as { code?: string }).code ?? (e instanceof Error ? e.name : "unknown")}`);
    return go(page);
  }
}
