// The whole life of a gift against a real PostgreSQL and a stand-in for Stripe.
import { getPayload, handleEndpoints, type BasePayload } from "payload";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { totp } from "@/cms/crypto";
import { checkoutParams, claim, giftKey, giftMark, onEvent, openCheckout, openPortal, readGiftKey, recordSession, repeating } from "@/cms/gifts";
import { giftsIn, sendGiftLink, sendReceipts, totals } from "@/cms/ledger";
import { seed } from "@/cms/seed";
import { fromCms } from "@/cms/load";
import { resolveChurch } from "@/lib/facts";
import { cleanGift, type Gift } from "@/lib/giving";
import { fakeStripe, KEY, signed, WHSEC } from "../stripe-fake";
import { reset } from "./reset";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (f: () => unknown) => { late.push(f); } }));
const late: (() => unknown)[] = [];
const uri = process.env.TEST_DATABASE_URI;
if (!uri || !/test/.test(uri)) throw new Error("Set TEST_DATABASE_URI to a database whose name contains 'test'");
const bank = fakeStripe();
Object.assign(process.env, { DATABASE_URI: uri, PAYLOAD_SECRET: "test-secret-0123456789", DATA_KEY: "test-data-key-0123456789-0123456789", MEDIA_DIR: "/tmp/renaissance-test-media-giving", STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: WHSEC, SITE_URL: "https://igreja.test" });

let payload: BasePayload;
let config: Awaited<typeof import("@payload-config")>["default"];
const cookies: Record<string, string> = {};
type Mail = { to: string; subject: string; text: string; attachments?: { filename: string; content: Buffer }[] };
let mail: Mail[] = [];
async function call(method: string, path: string, who = "", body?: object) {
  const res = await handleEndpoints({ config, request: new Request(`http://localhost/api${path}`, { method, headers: { host: "localhost", origin: "http://localhost", "content-type": "application/json", ...(who ? { cookie: cookies[who] } : {}) }, body: body && JSON.stringify(body) }) });
  const text = await res.text();
  return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
const PASSWORD = "uma-senha-longa-1";
const gift = (x: object = {}) => cleanGift({ fund: "dizimo", amount: 5000, rhythm: "once", fees: false, name: "Ana Lima", email: "ana@example.com", ...x });
const DIZIMO = { id: "dizimo", name: "Dízimo", kind: "oferta" as const };
const FEE = { percent: 2.9, fixed: 30, label: "Taxa" };
const open = async (x: object = {}, key = crypto.randomUUID()) => (await openCheckout(checkoutParams(gift(x), DIZIMO, FEE, "pt", "https://igreja.test"), key)).split("/").at(-1)!;
const rows = async () => (await payload.find({ collection: "contribuicoes", overrideAccess: true, showHiddenFields: true, pagination: false, depth: 0, sort: "id" })).docs;
const paid = async (x: object = {}, how: object = {}) => { const id = await open(x); await onEvent(payload, bank.pay(id, how)); return { id, gift: (await recordSession(payload, id)) as Gift }; };

beforeAll(async () => {
  process.env.STRIPE_TEST_SERVER = `http://127.0.0.1:${await bank.listen()}`;
  config = (await import("@payload-config")).default;
  payload = await getPayload({ config });
  await reset(payload);
  await seed(payload, { email: "owner@example.com", password: PASSWORD });
  for (const r of ["editor", "pastoral", "tesouraria"] as const) await payload.create({ collection: "users", data: { email: `${r}@example.com`, password: PASSWORD, roles: [r] }, overrideAccess: true });
  for (const r of ["owner", "editor", "pastoral", "tesouraria"]) {
    cookies[r] = (await call("POST", "/users/login", "", { email: `${r}@example.com`, password: PASSWORD })).cookie;
    if (r === "editor") continue;
    const { json } = await call("POST", "/users/mfa-setup", r);
    expect((await call("POST", "/users/mfa-verify", r, { code: totp(json.secret, Math.floor(Date.now() / 30_000)) })).json).toEqual({ ok: true });
  }
  payload.sendEmail = (async (m: Mail) => { mail.push(m); }) as typeof payload.sendEmail;
}, 60_000);
afterAll(async () => { bank.server.close(); await payload.destroy(); });
beforeEach(async () => { await payload.delete({ collection: "contribuicoes", where: { id: { exists: true } }, overrideAccess: true, context: { quiet: true } }); await payload.delete({ collection: "limites", where: { id: { exists: true } }, overrideAccess: true, context: { quiet: true } }); mail = []; late.length = 0; process.env.SMTP_HOST = "test"; });

test("closed until the church fills in everything, and then open", async () => {
  const site = async () => resolveChurch(await fromCms(payload), "public", "pt", new Date(), { connect: true, prayer: true, giving: true, email: true });
  const set = (data: object) => payload.updateGlobal({ slug: "ofertas", data, overrideAccess: true });
  await set({ aberta: true, nomeLegal: "Igreja Teste Inc", ein: "12-3456789" });
  await payload.updateGlobal({ slug: "formularios", data: { privacidadeAprovada: true }, overrideAccess: true });
  expect((await site()).giving).toMatchObject({ visible: false, works: false, legalName: "", funds: [] });
  await set({ textoConferido: true });
  expect((await site()).giving).toMatchObject({ visible: true, works: true, legalName: "Igreja Teste Inc", funds: [{ id: "dizimo", name: "Dízimo" }, { id: "oferta", name: "Oferta" }] });
  expect((await site()).giving.applePay).toBe(false);
  await set({ applePay: true });
  expect((await site()).giving.applePay).toBe(true);
  expect(resolveChurch(await fromCms(payload), "public").giving.visible).toBe(false);
  await expect(set({ ein: "123" })).rejects.toThrow();
});

describe("what is sent to Stripe", () => {
  test("one gift, a repeating gift, and the fee as its own line", async () => {
    const once = checkoutParams(gift(), DIZIMO, FEE, "pt", "https://igreja.test");
    expect(once).toMatchObject({ mode: "payment", submit_type: "donate", locale: "pt-BR", customer_email: "ana@example.com", success_url: "https://igreja.test/pt/ofertar/recibo?sessao={CHECKOUT_SESSION_ID}" });
    // Naming the ways to pay here would hide Apple Pay and the others that the church turns on in Stripe.
    for (const k of ["payment_method_types", "excluded_payment_method_types", "ui_mode", "wallet_options"]) expect(once).not.toHaveProperty(k);
    const month = checkoutParams(gift({ rhythm: "fortnight", fees: true }), DIZIMO, FEE, "es", "https://igreja.test");
    expect(month).toMatchObject({ mode: "subscription", locale: "es-419" });
    expect(month.line_items!.map((l) => [l.price_data!.unit_amount, l.price_data!.recurring])).toEqual([[5000, { interval: "week", interval_count: 2 }], [181, { interval: "week", interval_count: 2 }]]);
    expect(month).not.toHaveProperty("submit_type");
  });
  test("by the direct link, the name and the email come from the payment, once or repeating", async () => {
    const none = { name: "", email: "" };
    expect(checkoutParams(gift(none), DIZIMO, FEE, "pt", "https://igreja.test")).not.toHaveProperty("customer_email");
    for (const rhythm of ["once", "month"]) expect((await paid({ ...none, rhythm })).gift).toMatchObject({ name: "Carla Pagadora", email: "carla@example.com", cents: 5000, rhythm });
    // What someone wrote on the ticket still wins.
    expect((await paid()).gift).toMatchObject({ name: "Ana Lima", email: "ana@example.com" });
  });
  test("the same press twice opens one page; another amount opens another", async () => {
    const key = crypto.randomUUID();
    expect(await open({}, key)).toBe(await open({}, key));
    expect(await open({ amount: 6000 }, key)).not.toBe(await open({}, key));
  });
});

describe("writing down a gift", () => {
  test("nothing before paying; once after, however many notices arrive together", async () => {
    const id = await open();
    expect(await recordSession(payload, id)).toBeNull();
    expect(await rows()).toHaveLength(0);
    const event = bank.pay(id);
    await Promise.all([onEvent(payload, event), onEvent(payload, event), recordSession(payload, id), recordSession(payload, id)]);
    await onEvent(payload, event);
    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ valor: 50, situacao: "paga", forma: "cartao", fundoNome: "Dízimo", envio: "fila" });
    expect(JSON.stringify(all[0])).not.toMatch(/Ana Lima|ana@example/);
  });
  test("a bank payment waits until the money clears", async () => {
    const id = await open();
    bank.pay(id, { clears: false, type: "us_bank_account" });
    expect(await recordSession(payload, id)).toBe("waiting");
    expect(await rows()).toHaveLength(0);
    bank.db[id].payment_status = "paid";
    await onEvent(payload, { type: "checkout.session.async_payment_succeeded", data: { object: { id } } });
    expect((await rows())[0].forma).toBe("banco");
  });
  test("every month of a repeating gift gets its own receipt", async () => {
    const { id } = await paid({ rhythm: "month", fees: true });
    const sub = bank.db[id].subscription;
    for (let i = 0; i < 2; i++) await onEvent(payload, { type: "invoice.paid", data: { object: { id: bank.bill(sub).id } } });
    const all = await rows();
    expect(all.map((r) => [r.valor, r.ritmo])).toEqual([[51.81, "month"], [51.81, "month"], [51.81, "month"]]);
    expect(new Set(all.map((r) => r.recibo)).size).toBe(3);
    expect(await repeating(all)).toMatchObject([{ cents: 5181, rhythm: "month", ending: false, failing: false }]);
    bank.db[sub].status = "canceled";
    expect(await repeating(all)).toEqual([]);
  });
  test("payments in the same Stripe account that are not from this site are left alone", async () => {
    const other = bank.put({ id: "cs_other000001", object: "checkout.session", mode: "payment", status: "open", metadata: {}, amount_total: 900 });
    await onEvent(payload, bank.pay(other.id));
    await onEvent(payload, bank.refund(other.id, 900));
    expect(await rows()).toHaveLength(0);
  });
});

describe("money that goes back", () => {
  test("part, then all, each with a corrected receipt, and repeats change nothing", async () => {
    const { id } = await paid();
    await sendReceipts(payload);
    const event = bank.refund(id, 2000);
    await onEvent(payload, event);
    expect((await rows())[0]).toMatchObject({ situacao: "parcial", reembolsado: 20, envio: "fila" });
    await sendReceipts(payload);
    await onEvent(payload, event);
    expect((await rows())[0].envio).toBe("enviado");
    await onEvent(payload, bank.refund(id, 3000));
    expect((await rows())[0]).toMatchObject({ situacao: "reembolsada", reembolsado: 50 });
    await sendReceipts(payload);
    expect(mail.map((m) => m.subject.split(":")[0])).toEqual(["Seu recibo da Renaissance Church", "Recibo atualizado da Renaissance Church", "Recibo atualizado da Renaissance Church"]);
  });
  test("a refund that arrives before the payment is not lost, once or repeating", async () => {
    for (const rhythm of ["once", "month"]) { const id = await open({ rhythm }); bank.pay(id); await onEvent(payload, bank.refund(id, 5000)); }
    expect((await rows()).map((r) => r.situacao)).toEqual(["reembolsada", "reembolsada"]);
  });
  test("a dispute holds the receipt; won gives it back, lost takes it away", async () => {
    const a = await paid(), b = await paid();
    for (const x of [a, b]) await onEvent(payload, bank.dispute(x.id, "needs_response"));
    expect(totals(await giftsIn(payload, new Date().getFullYear())).gifted).toBe(0);
    await onEvent(payload, bank.dispute(a.id, "won")); await onEvent(payload, bank.dispute(b.id, "lost"));
    expect((await rows()).map((r) => [r.situacao, r.reembolsado])).toEqual([["paga", 0], ["reembolsada", 50]]);
  });
});

describe("receipts by email", () => {
  test("a PDF goes to the donor once, even with two senders", async () => {
    await paid();
    await Promise.all([sendReceipts(payload), sendReceipts(payload)]);
    await sendReceipts(payload, new Date(Date.now() + 3_600_000));
    expect(mail).toHaveLength(1);
    expect(mail[0]).toMatchObject({ to: "ana@example.com" });
    expect(mail[0].text).toMatch(/US\$\s50,00[\s\S]*https:\/\/igreja\.test\/recibo\/[0-9a-f]{64}/);
    expect(mail[0].attachments![0].content.subarray(0, 5).toString()).toBe("%PDF-");
  });
  test("mail down: it waits, tries again, and staff see it if it never works", async () => {
    await paid();
    const real = payload.sendEmail;
    payload.sendEmail = (async () => { throw new Error("down"); }) as typeof payload.sendEmail;
    let at = Date.now() + 1000;
    expect(await sendReceipts(payload, new Date(at))).toEqual({ sent: 0, failed: 1 });
    expect(await claim(payload, new Date(at + 60_000))).toEqual([]);
    for (let i = 0; i < 7; i++) { at += 24 * 3_600_000; await sendReceipts(payload, new Date(at)); }
    expect((await rows())[0]).toMatchObject({ envio: "falhou", tentativas: 8, situacao: "paga" });
    payload.sendEmail = real;
  });
  test("without a mail server nothing is lost or marked as sent", async () => {
    await paid(); delete process.env.SMTP_HOST;
    expect(await sendReceipts(payload)).toEqual({ sent: 0, failed: 0 });
    expect((await rows())[0].envio).toBe("fila");
  });
});

describe("the donor's link", () => {
  test("opens only that person's gifts, for thirty minutes, and cannot be altered", async () => {
    const now = Date.now(), mark = giftMark("Ana@Example.com "), key = giftKey(mark, 30, now);
    expect(readGiftKey(key, now + 29 * 60_000)).toBe(mark);
    expect(readGiftKey(key, now + 31 * 60_000)).toBeNull();
    const [m, e, s] = key.split(".");
    for (const bad of ["", "x", `${m}.${e}`, `${giftMark("outra@example.com")}.${e}.${s}`, `${m}.zzzzzzzz.${s}`]) expect(readGiftKey(bad, now)).toBeNull();
  });
  test("is sent only to someone who gave; the portal belongs to the same person", async () => {
    const { id } = await paid({ rhythm: "month" });
    await sendGiftLink(payload, "ninguem@example.com", "pt", "https://igreja.test");
    expect(mail).toHaveLength(0);
    await sendGiftLink(payload, "ANA@example.com", "en", "https://igreja.test");
    expect(mail[0].text).toContain("https://igreja.test/en/give/my-receipts?chave=");
    const g = (await rows())[0];
    expect(await openPortal(payload, giftMark("ana@example.com"), g.id, "https://igreja.test", "pt")).toContain("/portal");
    expect(await openPortal(payload, giftMark("outra@example.com"), g.id, "https://igreja.test", "pt")).toBeNull();
    expect(bank.calls.filter((c) => c.path === "billing_portal/sessions").at(-1)!.body.customer).toBe(bank.db[id].customer);
  });
});

describe("Stripe's door", () => {
  const post = async (payload_: string, header: string) => (await import("@/app/(site)/stripe/aviso/route")).POST(new Request("http://localhost/stripe/aviso", { method: "POST", body: payload_, headers: { "stripe-signature": header } }));
  test("a true signature is recorded; a false, altered or old one is refused", async () => {
    const event = bank.pay(await open()), good = signed(event);
    expect((await post(good.payload, signed(event, "whsec_other").header)).status).toBe(400);
    expect((await post(good.payload.replace("completed", "expired"), good.header)).status).toBe(400);
    expect((await post(good.payload, "")).status).toBe(400);
    expect(await rows()).toHaveLength(0);
    expect((await post(good.payload, good.header)).status).toBe(200);
    expect(await rows()).toHaveLength(1);
  });
  test("when Stripe cannot be asked, the answer is an error, so Stripe tries again", async () => {
    const s = signed({ type: "checkout.session.completed", data: { object: { id: "cs_missing0001" } } });
    expect((await post(s.payload, s.header)).status).toBe(500);
  });
});

describe("the treasurer", () => {
  const cash = (x: object = {}) => ({ nome: "José Pão", email: "", valor: 120.5, forma: "dinheiro", pagoEm: "2026-11-02T15:00:00.000Z", idioma: "pt", ...x });
  const fund = async () => (await payload.find({ collection: "fundos", where: { slug: { equals: "oferta" } }, overrideAccess: true })).docs[0].id;
  test("only the treasurer reads gifts: not the public, the owner, the editor or the pastor", async () => {
    await paid();
    const id = (await rows())[0].id;
    for (const who of ["", "owner", "editor", "pastoral"]) for (const path of ["/contribuicoes", `/contribuicoes/${id}`, "/contribuicoes/exportar?ano=2026"]) expect((await call("GET", path, who)).status, `${who} ${path}`).toBe(403);
    const r = await call("GET", `/contribuicoes/${id}`, "tesouraria");
    expect(r.json).toMatchObject({ nome: "Ana Lima", email: "ana@example.com", numero: expect.stringMatching(/^RC-\d{4}-\d{6}$/) });
    for (const k of ["chave", "recibo", "marca", "cliente", "intencao"]) expect(r.json).not.toHaveProperty(k);
  });
  test("cash typed by hand gets the same kind of record, and only honest values", async () => {
    const fundo = await fund();
    const ok = await call("POST", "/contribuicoes", "tesouraria", cash({ fundo, situacao: "reembolsada", chave: "pi_x", recibo: "x", reembolsado: 9 }));
    expect(ok.status).toBe(201);
    expect((await rows())[0]).toMatchObject({ valor: 120.5, situacao: "paga", reembolsado: 0, envio: "sem-email", fundoNome: "Oferta", chave: expect.stringMatching(/^mao_/), recibo: expect.stringMatching(/^[0-9a-f]{64}$/) });
    for (const bad of [{ forma: "cartao" }, { valor: 1.234 }, { valor: -5 }, { valor: 0 }, { fundo: null }, { email: "x@" }, { pagoEm: "2099-01-01T00:00:00.000Z" }, { nome: "" }]) expect((await call("POST", "/contribuicoes", "tesouraria", cash({ fundo, ...bad }))).status, JSON.stringify(bad)).toBeGreaterThanOrEqual(400);
    for (const who of ["", "owner", "editor", "pastoral"]) expect((await call("POST", "/contribuicoes", who, cash({ fundo }))).status).toBe(403);
    expect(await rows()).toHaveLength(1);
  });
  test("nothing can be rewritten or erased; a mistake is cancelled once", async () => {
    await call("POST", "/contribuicoes", "tesouraria", cash({ fundo: await fund(), email: "jose@example.com" }));
    const { id } = (await rows())[0];
    await call("PATCH", `/contribuicoes/${id}`, "tesouraria", { valor: 9999, nome: "Outro", notas: "ok" });
    expect((await rows())[0]).toMatchObject({ valor: 120.5, notas: "ok" });
    expect((await call("GET", `/contribuicoes/${id}`, "tesouraria")).json.nome).toBe("José Pão");
    expect((await call("DELETE", `/contribuicoes/${id}`, "tesouraria")).status).toBe(403);
    expect((await call("PATCH", `/contribuicoes/${id}`, "tesouraria", { situacao: "anulada" })).status).toBe(200);
    expect((await call("PATCH", `/contribuicoes/${id}`, "tesouraria", { situacao: "paga" })).status).toBe(400);
    expect(totals(await giftsIn(payload, 2026)).gifted).toBe(0);
    await paid();
    expect((await call("PATCH", `/contribuicoes/${(await rows())[1].id}`, "tesouraria", { situacao: "anulada" })).status).toBe(400);
  });
  test("the year follows Massachusetts, payments stay apart, and names cannot run as formulas", async () => {
    const fundo = await fund();
    await payload.create({ collection: "fundos", data: { nome: "Retiro", slug: "retiro", tipo: "pagamento", preco: 150, ativo: true }, overrideAccess: true }).catch(() => null);
    const retiro = (await payload.find({ collection: "fundos", where: { slug: { equals: "retiro" } }, overrideAccess: true })).docs[0].id;
    await call("POST", "/contribuicoes", "tesouraria", cash({ fundo, pagoEm: "2026-01-01T04:59:00.000Z" }));
    await call("POST", "/contribuicoes", "tesouraria", cash({ fundo, nome: '=1+1"', pagoEm: "2026-01-01T05:01:00.000Z" }));
    await call("POST", "/contribuicoes", "tesouraria", cash({ fundo: retiro, valor: 150 }));
    expect(totals(await giftsIn(payload, 2025))).toMatchObject({ gifted: 12050, paid: 0 });
    expect(totals(await giftsIn(payload, 2026))).toMatchObject({ gifted: 12050, paid: 15000 });
    const file = await call("GET", "/contribuicoes/exportar?ano=2026", "tesouraria");
    expect(file.text).toContain(`"'=1+1"""`);
    expect(file.text.trim().split("\r\n")).toHaveLength(3);
  });
});
