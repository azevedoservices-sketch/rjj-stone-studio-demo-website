import type Stripe from "stripe";
import type { BasePayload } from "payload";
import { sql } from "@payloadcms/db-postgres";
import { asLang, feeFor, normalEmail, receiptNumber, type Gift, type GiftInput, type GiftState, type Rhythm } from "@/lib/giving";
import { href, type Lang } from "@/lib/routes";
import { fingerprint, isSealed, open, same } from "./crypto";
import { stripe } from "./stripe";

/**
 * The ledger. Stripe is the only judge of whether money moved: a notice from Stripe only says where to look,
 * and the amount, the date and the state are always read again from Stripe itself. So repeated, late or
 * out-of-order notices all end in the same record.
 */
const MARK = "renaissance-site";
export const giftMark = (email: string) => fingerprint(`doador|${normalEmail(email)}`);
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : (x?.id ?? null));
const plain = (v?: string | null) => (v && isSealed(v) ? open(v) : (v ?? ""));
const quiet = { quiet: true };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const toGift = (d: Record<string, any>): Gift => ({
  id: d.id, number: receiptNumber(d.id, d.pagoEm), date: d.pagoEm, name: plain(d.nome), email: plain(d.email), cents: Math.round(d.valor * 100), refunded: Math.round((d.reembolsado ?? 0) * 100),
  fund: d.fundoNome ?? "", kind: d.tipo === "pagamento" ? "pagamento" : "oferta", way: d.forma, rhythm: (d.ritmo ?? "once") as Rhythm, state: d.situacao as GiftState, lang: asLang(d.idioma), token: d.recibo,
});
const one = async (payload: BasePayload, field: "chave" | "intencao" | "recibo", value: string) =>
  (await payload.find({ collection: "contribuicoes", where: { [field]: { equals: value } }, limit: 1, depth: 0, overrideAccess: true, showHiddenFields: true })).docs[0] ?? null;

/* ---------- Asking Stripe for a payment page ---------- */
const PERIOD = { week: ["week", 1], fortnight: ["week", 2], month: ["month", 1] } as const;
type Fund = { id: string; name: string; kind: "oferta" | "pagamento" };
export function checkoutParams(v: GiftInput, fund: Fund, fee: { percent: number; fixed: number; label: string }, lang: Lang, origin: string): Stripe.Checkout.SessionCreateParams {
  const recurring = v.rhythm === "once" ? undefined : { interval: PERIOD[v.rhythm][0], interval_count: PERIOD[v.rhythm][1] };
  const line = (name: string, unit_amount: number) => ({ quantity: 1, price_data: { currency: "usd", unit_amount, product_data: { name }, recurring } });
  const extra = v.fees ? feeFor(v.amount, fee.percent, fee.fixed) : 0;
  const metadata = { origem: MARK, fundo: fund.id, fundo_nome: fund.name, tipo: fund.kind, ritmo: v.rhythm, idioma: lang, ...(v.name ? { nome: v.name } : {}), ...(v.email ? { email: v.email } : {}) };
  const back = origin + href(lang, "give");
  return {
    mode: recurring ? "subscription" : "payment",
    line_items: [line(fund.name, v.amount), ...(extra ? [line(fee.label, extra)] : [])],
    ...(v.email ? { customer_email: v.email } : {}), locale: lang === "pt" ? "pt-BR" : lang === "es" ? "es-419" : "en",
    success_url: `${origin}${href(lang, "receipt")}?sessao={CHECKOUT_SESSION_ID}`, cancel_url: back, metadata,
    ...(recurring ? { subscription_data: { metadata } } : { submit_type: fund.kind === "oferta" ? ("donate" as const) : ("pay" as const), payment_intent_data: { metadata, description: fund.name } }),
  };
}
export async function openCheckout(params: Stripe.Checkout.SessionCreateParams, key: string) {
  // The same press sent twice opens the same page. A changed amount opens a new one.
  const session = await stripe().checkout.sessions.create(params, { idempotencyKey: fingerprint(key + JSON.stringify(params)) });
  if (!session.url) throw new Error("Stripe gave no page");
  return session.url;
}

/* ---------- Writing down what Stripe confirms ---------- */
type Paid = { key: string; intent: string | null; cents: number; at: number; way: string; customer: string | null; subscription: string | null; meta: Record<string, string>; who?: { name?: string | null; email?: string | null } | null };
async function save(payload: BasePayload, p: Paid) {
  const known = await one(payload, "chave", p.key);
  if (known) return toGift(known);
  // Someone who came by the direct link typed nothing here, so the name and email are the ones given with the payment.
  const m: Record<string, string> = { ...p.meta, nome: p.meta.nome || p.who?.name?.trim().slice(0, 120) || "", email: p.meta.email || normalEmail(p.who?.email ?? "") };
  const fund = (await payload.find({ collection: "fundos", where: { slug: { equals: m.fundo ?? "" } }, limit: 1, depth: 0, overrideAccess: true })).docs[0];
  try {
    const doc = await payload.create({ collection: "contribuicoes", overrideAccess: true, showHiddenFields: true, depth: 0, context: quiet, data: {
      nome: m.nome || "-", email: m.email, valor: p.cents / 100, reembolsado: 0, fundo: fund?.id, fundoNome: m.fundo_nome || fund?.nome || "-", tipo: m.tipo === "pagamento" ? "pagamento" : "oferta", forma: p.way as "cartao",
      ritmo: (m.ritmo ?? "once") as Rhythm, pagoEm: new Date(p.at * 1000).toISOString(), idioma: asLang(m.idioma), situacao: "paga", chave: p.key, intencao: p.intent, cliente: p.customer, assinatura: p.subscription,
    } });
    return toGift(doc);
  } catch (e) {
    // The page and the notice can arrive together. The database keeps one, and both read it.
    const other = await one(payload, "chave", p.key);
    if (other) return toGift(other);
    throw e;
  }
}
const WAYS: Record<string, string> = { card: "cartao", us_bank_account: "banco", link: "cartao" };
const wayOf = (c: Stripe.Charge | null) => (c ? (WAYS[c.payment_method_details?.type ?? ""] ?? "outro") : "cartao");

/** A gift, or "waiting" when a bank payment takes days to clear, or null when there is nothing of ours. */
export async function recordSession(payload: BasePayload, id: string): Promise<Gift | "waiting" | null> {
  const s = await stripe().checkout.sessions.retrieve(id, { expand: ["payment_intent.latest_charge"] });
  if (s.metadata?.origem !== MARK) return null;
  if (s.mode === "subscription") { const invoice = idOf(s.invoice); return invoice ? recordInvoice(payload, invoice) : null; }
  if (s.payment_status !== "paid") return s.status === "complete" ? "waiting" : null;
  const intent = s.payment_intent as Stripe.PaymentIntent;
  const charge = intent.latest_charge as Stripe.Charge | null;
  return save(payload, { key: intent.id, intent: intent.id, cents: s.amount_total!, at: charge?.created ?? intent.created, way: wayOf(charge), customer: idOf(s.customer), subscription: null, meta: s.metadata, who: { name: s.customer_details?.name ?? charge?.billing_details?.name, email: s.customer_details?.email ?? charge?.billing_details?.email } });
}
export async function recordInvoice(payload: BasePayload, id: string): Promise<Gift | "waiting" | null> {
  const inv = await stripe().invoices.retrieve(id, { expand: ["payments"] });
  const sub = inv.parent?.subscription_details;
  const meta = sub?.metadata;
  if (meta?.origem !== MARK) return null;
  if (inv.status !== "paid") return "waiting";
  if (!inv.amount_paid) return null;
  const intent = idOf(inv.payments?.data.find((p) => p.status === "paid")?.payment.payment_intent);
  const full = intent ? await stripe().paymentIntents.retrieve(intent, { expand: ["latest_charge"] }) : null;
  return save(payload, { key: inv.id!, intent, cents: inv.amount_paid, at: inv.status_transitions.paid_at ?? inv.created, way: wayOf((full?.latest_charge ?? null) as Stripe.Charge | null), customer: idOf(inv.customer), subscription: idOf(sub?.subscription), meta, who: { name: inv.customer_name, email: inv.customer_email } });
}
/** Refunds and disputes. The receipt already sent must stop being true, so a corrected one goes out. */
export async function updateCharge(payload: BasePayload, id: string) {
  const c = await stripe().charges.retrieve(id);
  const intent = idOf(c.payment_intent);
  if (!intent) return;
  let doc = await one(payload, "intencao", intent);
  if (!doc) {
    // The refund arrived before the payment did.
    const s = (await stripe().checkout.sessions.list({ payment_intent: intent, limit: 1 })).data[0];
    if (s) await recordSession(payload, s.id);
    else { const p = (await stripe().invoicePayments.list({ payment: { type: "payment_intent", payment_intent: intent }, limit: 1 })).data[0]; if (p) await recordInvoice(payload, idOf(p.invoice)!); }
    doc = await one(payload, "intencao", intent);
    if (!doc) return;
  }
  const total = Math.round(doc.valor * 100);
  let refunded = c.amount_refunded, state: GiftState = refunded >= total ? "reembolsada" : refunded > 0 ? "parcial" : "paga";
  if (c.disputed) {
    const status = (await stripe().disputes.list({ charge: c.id, limit: 1 })).data[0]?.status ?? "";
    if (status === "lost") { refunded = total; state = "reembolsada"; } else if (!/^(won|prevented|warning_)/.test(status)) state = "contestada";
  }
  const before = Math.round((doc.reembolsado ?? 0) * 100);
  if (state === doc.situacao && refunded === before) return;
  await payload.update({ collection: "contribuicoes", id: doc.id, overrideAccess: true, data: { situacao: state, reembolsado: refunded / 100, ...(refunded !== before && doc.envio !== "sem-email" ? { envio: "fila" as const, tentativas: 0, proxima: new Date().toISOString() } : {}) } });
}
export const EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded", "invoice.paid", "charge.refunded", "charge.dispute.created", "charge.dispute.closed"];
export async function onEvent(payload: BasePayload, event: { type: string; data: { object: unknown } }) {
  const o = event.data.object as { id: string; charge?: string | { id: string } };
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") await recordSession(payload, o.id);
  else if (event.type === "invoice.paid") await recordInvoice(payload, o.id);
  else if (event.type === "charge.refunded") await updateCharge(payload, o.id);
  else if (event.type === "charge.dispute.created" || event.type === "charge.dispute.closed") { const c = idOf(o.charge); if (c) await updateCharge(payload, c); }
}

/* ---------- The donor's own page, opened by a link sent to their email ---------- */
const seal = (body: string) => fingerprint(`meus-recibos|${body}`);
export const giftKey = (mark: string, minutes = 30, now = Date.now()) => { const body = `${mark}.${(now + minutes * 60_000).toString(36)}`; return `${body}.${seal(body)}`; };
export function readGiftKey(key: string, now = Date.now()): string | null {
  const m = key.match(/^([\w-]{32})\.([0-9a-z]{1,12})\.([\w-]{32})$/);
  return m && same(m[3], seal(`${m[1]}.${m[2]}`)) && parseInt(m[2], 36) > now ? m[1] : null;
}
const HIDE = { situacao: { not_equals: "anulada" } };
export const giftsOf = async (payload: BasePayload, mark: string) =>
  (await payload.find({ collection: "contribuicoes", where: { and: [{ marca: { equals: mark } }, HIDE] }, sort: "-pagoEm", pagination: false, depth: 0, overrideAccess: true, showHiddenFields: true })).docs;
export const giftByToken = async (payload: BasePayload, token: string) => { const d = /^[0-9a-f]{64}$/.test(token) ? await one(payload, "recibo", token) : null; return d && toGift(d); };

/** Repeating gifts that Stripe says are still running. */
export async function repeating(docs: { id: number; assinatura?: string | null; fundoNome?: string | null }[]) {
  const seen = new Map<string, number>();
  for (const d of docs) if (d.assinatura && !seen.has(d.assinatura)) seen.set(d.assinatura, d.id);
  const list = await Promise.all([...seen].slice(0, 12).map(async ([sub, gift]) => {
    const s = await stripe().subscriptions.retrieve(sub).catch(() => null);
    if (!s || !["active", "past_due", "unpaid", "trialing"].includes(s.status)) return null;
    return { gift, cents: s.items.data.reduce((n, i) => n + (i.price.unit_amount ?? 0) * (i.quantity ?? 1), 0), fund: s.metadata.fundo_nome ?? "", rhythm: (s.metadata.ritmo ?? "month") as Rhythm, ending: s.cancel_at_period_end || Boolean(s.cancel_at), failing: s.status !== "active" && s.status !== "trialing", next: new Date((s.items.data[0]?.current_period_end ?? 0) * 1000).toISOString() };
  }));
  return list.flatMap((x) => (x ? [x] : []));
}
export async function openPortal(payload: BasePayload, mark: string, gift: number, back: string, lang: Lang) {
  const d = (await giftsOf(payload, mark)).find((x) => x.id === gift);
  if (!d?.cliente) return null;
  return (await stripe().billingPortal.sessions.create({ customer: d.cliente, return_url: back, locale: lang === "pt" ? "pt-BR" : lang === "es" ? "es-419" : "en" })).url;
}

/** Takes a receipt out of the queue for ten minutes, so that two senders never send the same one. */
export async function claim(payload: BasePayload, now: Date, id?: number, limit = 40) {
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: { id: number }[] }> } }).drizzle;
  const { rows } = await db.execute(sql`update contribuicoes set proxima = ${new Date(now.getTime() + 10 * 60_000).toISOString()}, tentativas = coalesce(tentativas, 0) + 1
    where id in (select id from contribuicoes where envio = 'fila' and proxima <= ${now.toISOString()} ${id ? sql`and id = ${id}` : sql``} order by proxima limit ${limit} for update skip locked) returning id`);
  return rows.map((r) => Number(r.id));
}
