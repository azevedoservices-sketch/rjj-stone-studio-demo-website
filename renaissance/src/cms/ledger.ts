import type { BasePayload, Endpoint } from "payload";
import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { pt } from "@/i18n/pt";
import { fill, formatVenue } from "@/lib/format";
import { giftDay, greet, money, net, type Gift } from "@/lib/giving";
import { href, type Lang } from "@/lib/routes";
import { allowed } from "./access";
import { claim, giftKey, giftMark, toGift } from "./gifts";
import { receiptPdf, type Issuer } from "./pdf";

const DICT = { pt, en, es };
/** Who signs the receipts, straight from the church's own records. */
export async function issuer(payload: BasePayload): Promise<Issuer> {
  const [of, ig] = await Promise.all([payload.findGlobal({ slug: "ofertas", overrideAccess: true }), payload.findGlobal({ slug: "igreja", overrideAccess: true })]);
  const a = ig.endereco;
  return { legalName: of.nomeLegal || "Renaissance Church", ein: of.ein || undefined, address: a?.rua ? formatVenue({ street: a.rua, unit: a.unidade || undefined, city: a.cidade || "" }) : "" };
}
const site = () => process.env.SITE_URL ?? "";

/** Sends receipts that are waiting. A failure waits longer each time, and after eight tries staff see it in the panel. */
export async function sendReceipts(payload: BasePayload, now = new Date(), id?: number) {
  let sent = 0, failed = 0;
  if (!process.env.SMTP_HOST) return { sent, failed };
  const from = await issuer(payload);
  for (const gift of await claim(payload, now, id)) {
    const doc = await payload.findByID({ collection: "contribuicoes", id: gift, depth: 0, overrideAccess: true, showHiddenFields: true });
    const g = toGift(doc), t = DICT[g.lang].receipt, fixed = g.state !== "paga";
    const values = { number: g.number, name: g.name, amount: money(g.cents, g.lang), fund: g.fund, state: t.states[g.state], link: `${site()}/recibo/${g.token}` };
    // Only if nothing changed meanwhile: a refund during the sending must keep its own notice.
    const settle = (data: object) => payload.update({ collection: "contribuicoes", where: { and: [{ id: { equals: gift } }, { situacao: { equals: doc.situacao } }, { reembolsado: { equals: doc.reembolsado ?? 0 } }] }, overrideAccess: true, context: { quiet: true }, data });
    try {
      await payload.sendEmail({ to: g.email, subject: fill(fixed ? t.mailSubjectFixed : t.mailSubject, values), text: fill(greet(fixed ? t.mailBodyFixed : t.mailBody, g.name), values), attachments: [{ filename: `${g.number}.pdf`, content: await receiptPdf(g, from), contentType: "application/pdf" }] });
      await settle({ envio: "enviado" });
      sent++;
    } catch {
      const tries = doc.tentativas ?? 1;
      await settle({ envio: tries >= 8 ? "falhou" : "fila", proxima: new Date(now.getTime() + 2 ** tries * 60_000).toISOString() });
      failed++;
    }
  }
  return { sent, failed };
}
/** Says nothing about whether the address is known. */
export async function sendGiftLink(payload: BasePayload, email: string, lang: Lang, origin: string) {
  const mark = giftMark(email);
  if (!(await payload.count({ collection: "contribuicoes", where: { marca: { equals: mark } }, overrideAccess: true })).totalDocs) return;
  const t = DICT[lang].mine;
  await payload.sendEmail({ to: email, subject: t.mailSubject, text: fill(t.mailBody, { link: `${origin}${href(lang, "mine")}?chave=${giftKey(mark)}` }) });
}

/* ---------- For the treasurer ---------- */
/** Wider than the year by a day on each side, then cut by the church's own calendar. */
export async function giftsIn(payload: BasePayload, year: number): Promise<Gift[]> {
  const { docs } = await payload.find({ collection: "contribuicoes", where: { and: [{ pagoEm: { greater_than_equal: `${year}-01-01T00:00:00.000Z` } }, { pagoEm: { less_than: `${year + 1}-01-02T00:00:00.000Z` } }] }, sort: "pagoEm", pagination: false, depth: 0, overrideAccess: true, showHiddenFields: true });
  return docs.map(toGift).filter((g) => giftDay(g.date).startsWith(String(year)));
}
export function totals(gifts: Gift[]) {
  const funds = new Map<string, number>();
  let gifted = 0, paid = 0;
  for (const g of gifts) { const n = net(g); if (g.kind === "oferta") gifted += n; else paid += n; if (n) funds.set(g.fund, (funds.get(g.fund) ?? 0) + n); }
  return { gifted, paid, funds: [...funds].sort((a, b) => b[1] - a[1]) };
}
/** A cell that starts like a formula is turned into text, so a typed name can never run in a spreadsheet. */
const cell = (v: string | number) => { const s = String(v); return `"${(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
export const csv = (gifts: Gift[]) =>
  "\ufeff" + [["Recibo", "Data", "Nome", "E-mail", "Destino", "Tipo", "Forma", "Frequência", "Situação", "Valor", "Devolvido", "Líquido"],
    ...gifts.map((g) => [g.number, giftDay(g.date), g.name, g.email, g.fund, g.kind, pt.receipt.ways[g.way as "cartao"] ?? g.way, pt.give.rhythms[g.rhythm], pt.receipt.states[g.state], ...[g.cents, g.refunded, net(g)].map((c) => Number((c / 100).toFixed(2)))])]
    .map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
export const giftEndpoints: Endpoint[] = [{
  path: "/exportar", method: "get",
  handler: async (req) => {
    if (!(await allowed(req, "tesouraria"))) return Response.json({ error: "no" }, { status: 403 });
    const year = Number(req.query?.ano);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return Response.json({ error: "ano" }, { status: 400 });
    await req.payload.create({ collection: "historico", data: { acao: "exportou", onde: "contribuicoes", registro: String(year), quem: req.user?.email ?? "" }, overrideAccess: true });
    return new Response(csv(await giftsIn(req.payload, year)), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="contribuicoes-${year}.csv"`, "Cache-Control": "no-store" } });
  },
}];
