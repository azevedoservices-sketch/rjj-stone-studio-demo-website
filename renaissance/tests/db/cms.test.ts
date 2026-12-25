// Runs against a real PostgreSQL. Uses TEST_DATABASE_URI only, and empties it first.
import { createServer } from "node:net";
import { sql } from "@payloadcms/db-postgres";
import { getPayload, handleEndpoints, type BasePayload } from "payload";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { clearCache } from "@/cms/cache";
import { totp } from "@/cms/crypto";
import { fromCms, loadChurch } from "@/cms/load";
import { seed } from "@/cms/seed";
import { runTasks, submit } from "@/cms/submit";
import type { Role } from "@/cms/access";
import { church } from "@/content/church";
import { resolveChurch } from "@/lib/facts";
import { findGathering, nextGathering } from "@/lib/schedule";
import { reset } from "./reset";

const uri = process.env.TEST_DATABASE_URI;
if (!uri || !/test/.test(uri)) throw new Error("Set TEST_DATABASE_URI to a database whose name contains 'test'");
Object.assign(process.env, { DATABASE_URI: uri, PAYLOAD_SECRET: "test-secret-0123456789", DATA_KEY: "test-data-key-0123456789-0123456789", MEDIA_DIR: "/tmp/renaissance-test-media" });

let payload: BasePayload;
let config: Awaited<typeof import("@payload-config")>["default"];
const db = (q: ReturnType<typeof sql>) => (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle.execute(q);
const PASSWORD = "uma-senha-longa-1";
const HOST = "http://localhost";

async function call(method: string, path: string, cookie = "", body?: object) {
  const request = new Request(HOST + "/api" + path, { method, headers: { host: "localhost", origin: HOST, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) });
  const res = await handleEndpoints({ config, request });
  const text = await res.text();
  let json: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
const email = (r: string) => `${r}@example.com`;
const login = async (r: string) => (await call("POST", "/users/login", "", { email: email(r), password: PASSWORD })).cookie;
/** Signs in and finishes the second step, the way a person does. */
async function full(r: string) {
  const cookie = await login(r);
  const { json } = await call("POST", "/users/mfa-setup", cookie);
  const ok = await call("POST", "/users/mfa-verify", cookie, { code: totp(json.secret, Math.floor(Date.now() / 30_000)) });
  expect(ok.json).toEqual({ ok: true });
  return cookie;
}
const uuid = () => crypto.randomUUID();
const prayer = (extra: object = {}) => ({ key: uuid(), seconds: 9, lang: "pt", adult: true, text: "SEGREDO: ore pela minha mãe", reply: true, name: "Nome Secreto", contact: "(508) 555-0100", ...extra });
const card = (extra: object = {}) => ({ key: uuid(), seconds: 9, lang: "es", adult: true, interests: ["visita"], name: "Ana", way: "telefone", contact: "(508) 555-0100", extra: "Oi", sms: true, whatsapp: false, privacy: true, ...extra });

const c: Record<Role, string> = { owner: "", editor: "", pastoral: "", tesouraria: "", viewer: "" };
beforeAll(async () => {
  config = (await import("@payload-config")).default;
  payload = await getPayload({ config });
  await reset(payload);
  expect(await seed(payload, { email: email("owner"), password: PASSWORD })).toBe("filled");
  for (const r of ["editor", "pastoral", "viewer"] as const) await payload.create({ collection: "users", data: { email: email(r), password: PASSWORD, roles: [r] }, overrideAccess: true });
  c.owner = await full("owner"); c.pastoral = await full("pastoral"); c.editor = await login("editor"); c.viewer = await login("viewer");
}, 60_000);
afterAll(async () => { await payload.destroy(); });

test("the first fill copies the content file exactly, and never runs twice", async () => {
  const [a, b] = [resolveChurch(church, "public"), resolveChurch(await fromCms(payload), "public")];
  for (const key of ["schedule", "contact", "journey", "questions", "about", "hasArrival", "languages", "welcome"] as const) expect(JSON.parse(JSON.stringify(b[key])), key).toEqual(JSON.parse(JSON.stringify(a[key])));
  expect(b.messages.map((m) => [m.slug, m.title, m.speaker, m.videoId])).toEqual(a.messages.map((m) => [m.slug, m.title, m.speaker, m.videoId]));
  expect(b.community.map((p) => p.alt)).toEqual(a.community.map((p) => p.alt));
  expect(resolveChurch(await fromCms(payload), "preview", "en").questions.map((q) => q.question)).toEqual(resolveChurch(church, "preview", "en").questions.map((q) => q.question));
  expect(await seed(payload)).toBe("already filled");
});

describe("who can do what", () => {
  test("the public can read and create nothing", async () => {
    for (const s of ["cultos", "mudancas", "mensagens", "contatos", "oracoes", "users", "historico", "avisos-equipe", "limites", "globals/igreja", "globals/formularios"]) {
      const r = await call("GET", `/${s}`);
      expect(r.status, s).toBe(403);
    }
    for (const s of ["oracoes", "contatos", "users", "mudancas"]) expect((await call("POST", `/${s}`, "", {})).status, s).toBe(403);
    expect((await call("POST", "/users/first-register", "", { email: "x@example.com", password: PASSWORD })).status).toBe(403);
  });
  test("prayers: only pastoral. Owner, editor and viewer are refused", async () => {
    await submit(payload, "oracao", prayer(), "roles", 90);
    for (const r of ["owner", "editor", "viewer"] as const) for (const p of ["/oracoes", "/oracoes/1", "/oracoes/count", "/oracoes?where[pedido][like]=v1"]) expect((await call("GET", p, c[r])).status, `${r} ${p}`).toBe(403);
    const ok = await call("GET", "/oracoes", c.pastoral);
    expect(ok.json.docs[0]).toMatchObject({ pedido: "SEGREDO: ore pela minha mãe", nome: "Nome Secreto", contato: "(508) 555-0100" });
    expect(ok.text).not.toContain("chave");
  });
  test("a password alone opens nothing protected", async () => {
    for (const r of ["owner", "pastoral"] as const) {
      const half = await login(r);
      for (const p of ["/oracoes", "/contatos", "/cultos", "/historico"]) expect((await call("GET", p, half)).status, `${r} ${p}`).toBe(403);
      // A stolen password cannot link a new phone either.
      expect((await call("POST", "/users/mfa-setup", half)).json).toEqual({ enabled: true });
    }
  });
  test("codes: a wrong one, a used one and guessing are all refused", async () => {
    await payload.create({ collection: "users", data: { email: email("codes"), password: PASSWORD, roles: ["pastoral"] }, overrideAccess: true });
    const cookie = await login("codes");
    const { json } = await call("POST", "/users/mfa-setup", cookie);
    const code = totp(json.secret, Math.floor(Date.now() / 30_000));
    expect((await call("POST", "/users/mfa-verify", cookie, { code: code === "000000" ? "111111" : "000000" })).status).toBe(400);
    expect((await call("POST", "/users/mfa-verify", cookie, { code })).status).toBe(200);
    expect((await call("POST", "/users/mfa-verify", await login("codes"), { code })).status).toBe(400);
    const tries = [];
    for (let i = 0; i < 9; i++) tries.push((await call("POST", "/users/mfa-verify", cookie, { code: "123456" })).status);
    expect(tries.at(-1)).toBe(429);
  });
  test("nobody can promote themselves or touch their own second step", async () => {
    const me = (await call("GET", "/users/me", c.editor)).json.user;
    expect(JSON.stringify(me)).not.toMatch(/mfaSecret|mfaSessions/);
    await call("PATCH", `/users/${me.id}`, c.editor, { roles: ["owner", "pastoral"], mfaEnabled: true, mfaSessions: [{ sid: "x" }], mfaSecret: "x" });
    const after = await payload.findByID({ collection: "users", id: me.id, showHiddenFields: true, overrideAccess: true });
    expect(after.roles).toEqual(["editor"]);
    expect(after.mfaEnabled).toBe(false);
    expect(after.mfaSecret ?? null).toBeNull();
    expect((await call("GET", "/users", c.editor)).json.docs).toHaveLength(1);
  });
  test("viewer looks, editor edits, neither sees people", async () => {
    expect((await call("GET", "/mensagens", c.viewer)).status).toBe(200);
    expect((await call("PATCH", "/mensagens/1", c.viewer, { titulo: "x" })).status).toBe(403);
    expect((await call("PATCH", "/mensagens/1", c.editor, { duracao: "46:32" })).status).toBe(200);
    for (const r of ["viewer", "editor"] as const) for (const p of ["/contatos", "/historico", "/globals/formularios", "/avisos-equipe"]) expect((await call("GET", p, c[r])).status, `${r} ${p}`).toBe(403);
  });
  test("history says who and what, never the words", async () => {
    const r = await call("GET", "/historico?limit=100", c.owner);
    expect(r.json.docs.some((d: { quem: string; onde: string }) => d.quem === email("editor") && d.onde === "mensagens")).toBe(true);
    expect(r.text).not.toMatch(/SEGREDO|Nome Secreto|555-0100/);
    expect((await call("DELETE", "/historico/1", c.owner)).status).toBe(403);
  });
});

describe("requests from visitors", () => {
  test("the database holds no readable prayer, name or contact", async () => {
    await submit(payload, "oracao", prayer({ text: "v1.SEGREDO disfarçado" }), "enc", 90);
    const raw = JSON.stringify((await db(sql`select * from oracoes`)).rows);
    expect(raw).not.toMatch(/SEGREDO|Secreto|555-0100/);
    expect((await call("GET", "/oracoes?sort=-createdAt", c.pastoral)).json.docs[0].pedido).toBe("v1.SEGREDO disfarçado");
  });
  test("a pastor can mark one as prayed for without damaging it", async () => {
    const id = (await call("GET", "/oracoes?sort=createdAt", c.pastoral)).json.docs[0].id;
    await call("PATCH", `/oracoes/${id}`, c.pastoral, { situacao: "orado", pedido: "trocado" });
    expect((await call("GET", `/oracoes/${id}`, c.pastoral)).json).toMatchObject({ situacao: "orado", pedido: "SEGREDO: ore pela minha mãe" });
    expect(JSON.stringify((await db(sql`select * from oracoes`)).rows)).not.toContain("SEGREDO");
  });
  test("sending twice saves once, even at the same instant", async () => {
    const same = card();
    const results = await Promise.all([1, 2, 3].map(() => submit(payload, "conexao", same, "twice", 90)));
    expect(results.map((r) => r.body.saved)).toEqual([true, true, true]);
    expect((await payload.count({ collection: "contatos", where: { chave: { equals: same.key } }, overrideAccess: true })).totalDocs).toBe(1);
  });
  test("bad data, bots and floods are refused and never told it was saved", async () => {
    expect(await submit(payload, "conexao", card({ contact: "1" }), "bad", 90)).toMatchObject({ status: 422, body: { saved: false } });
    expect(await submit(payload, "conexao", card({ site: "spam" }), "bad", 90)).toMatchObject({ status: 400, body: { saved: false } });
    expect(await submit(payload, "conexao", card({ seconds: 0 }), "bad", 90)).toMatchObject({ status: 400, body: { saved: false } });
    const all = [];
    for (let i = 0; i < 7; i++) all.push((await submit(payload, "conexao", card(), "flood", 90)).status);
    expect(all).toEqual([200, 200, 200, 200, 200, 200, 429]);
    expect(JSON.stringify((await db(sql`select * from limites`)).rows)).not.toContain("flood");
  });
  test("consent for messages is kept only for a phone number", async () => {
    const mail = card({ way: "email", contact: "ana@example.com", sms: true, whatsapp: true });
    await submit(payload, "conexao", mail, "consent", 90);
    const doc = (await payload.find({ collection: "contatos", where: { chave: { equals: mail.key } }, overrideAccess: true, showHiddenFields: true })).docs[0];
    expect(doc).toMatchObject({ sms: false, whatsapp: false, idioma: "es" });
  });
  test("prayers are deleted on their date and not before", async () => {
    const before = (await payload.count({ collection: "oracoes", overrideAccess: true })).totalDocs;
    expect(before).toBeGreaterThan(0);
    expect((await runTasks(payload, new Date(Date.now() + 89 * 86_400_000))).deletedPrayers).toBe(0);
    expect((await runTasks(payload, new Date(Date.now() + 91 * 86_400_000))).deletedPrayers).toBe(before);
    expect((await db(sql`select * from oracoes`)).rows).toEqual([]);
  });
});

test("email down: the record stays, the notice waits and is sent later, with no content in it", async () => {
  await payload.updateGlobal({ slug: "formularios", data: { emails: ["pastor@example.com"] }, overrideAccess: true });
  await db(sql`delete from avisos_equipe`);
  const request = prayer();
  expect((await submit(payload, "oracao", request, "mail", 90)).body.saved).toBe(true);
  process.env.SMTP_HOST = "127.0.0.1";
  const nodemailer = (await import("nodemailer")).default;
  const real = payload.sendEmail;
  const over = (port: number) => { const t = nodemailer.createTransport({ host: "127.0.0.1", port, ignoreTLS: true, connectionTimeout: 1000 }); payload.sendEmail = ((m: object) => t.sendMail({ from: "site@example.com", ...m })) as typeof payload.sendEmail; };
  over(1);
  expect(await runTasks(payload)).toMatchObject({ sent: 0, failed: 1 });
  expect((await payload.count({ collection: "oracoes", overrideAccess: true })).totalDocs).toBe(1);
  // A tiny mail server that keeps what it receives.
  let got = "";
  const server = createServer((s) => {
    let data = false; s.write("220 ok\r\n");
    s.on("data", (b) => { const t = b.toString(); got += t; for (const line of t.split("\r\n").filter(Boolean)) { if (data) { if (line === ".") { data = false; s.write("250 ok\r\n"); } } else if (line === "DATA") { data = true; s.write("354 go\r\n"); } else if (line === "QUIT") s.end("221 bye\r\n"); else s.write("250 ok\r\n"); } });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  over((server.address() as { port: number }).port);
  expect(await runTasks(payload, new Date(Date.now() + 3 * 60_000))).toMatchObject({ sent: 1, failed: 0 });
  expect(await runTasks(payload, new Date(Date.now() + 9 * 60_000))).toMatchObject({ sent: 0, failed: 0 });
  server.close(); payload.sendEmail = real; delete process.env.SMTP_HOST;
  expect(got).toContain("pastor@example.com");
  expect(got).not.toMatch(/SEGREDO|Secreto|555-0100/);
});

describe("one change, visible at once", () => {
  const now = new Date("2027-01-06T17:00:00Z");
  const site = async () => { clearCache(); return resolveChurch(await loadChurch(), "public", "pt", now); };
  const change = (data: object) => call("POST", "/mudancas", c.editor, { culto: 1, data: "2027-01-10", ...data });
  const undo = (id: number) => call("DELETE", `/mudancas/${id}`, c.editor);
  test("cancel one Sunday, then undo", async () => {
    const r = await change({ tipo: "cancelar" });
    expect(r.status).toBe(201);
    let s = await site();
    expect(findGathering(s.schedule, "domingo-manha-2027-01-10", now)?.cancelled).toBe(true);
    expect(findGathering(s.schedule, "domingo-manha-2027-01-17", now)?.cancelled).toBeFalsy();
    expect(nextGathering(s.schedule, now).gathering?.id).toBe("domingo-noite-2027-01-10");
    // The same date cannot hold two contradictory changes.
    expect((await change({ tipo: "horario", hora: "11:00" })).status).toBe(400);
    await undo(r.json.doc.id);
    s = await site();
    expect(nextGathering(s.schedule, now).gathering?.id).toBe("domingo-manha-2027-01-10");
  });
  test("new time, new place, and place not known yet", async () => {
    let r = await change({ tipo: "horario", hora: "11:30" });
    expect(nextGathering((await site()).schedule, now).gathering).toMatchObject({ time: "11:30", startsAt: "2027-01-10T16:30:00.000Z" });
    await undo(r.json.doc.id);
    r = await change({ tipo: "local", rua: "1 Test St", cidade: "Hudson, MA" });
    expect(nextGathering((await site()).schedule, now).gathering?.venue).toMatchObject({ street: "1 Test St", city: "Hudson, MA" });
    await undo(r.json.doc.id);
    r = await change({ tipo: "local" });
    expect(nextGathering((await site()).schedule, now).gathering?.venue).toBeNull();
    await undo(r.json.doc.id);
  });
  test("impossible dates and times are refused", async () => {
    for (const bad of [{ data: "2027-13-40", tipo: "cancelar" }, { data: "2027-02-30", tipo: "cancelar" }, { tipo: "horario", hora: "25:00" }, { tipo: "horario" }]) expect((await change(bad)).status, JSON.stringify(bad)).toBe(400);
  });
  test("saving clears the copy the site was using", async () => {
    clearCache();
    const count = async () => (await loadChurch()).exceptions.length;
    const before = await count();
    const r = await change({ tipo: "cancelar" });
    expect(await count()).toBe(before + 1);
    await undo(r.json.doc.id);
    expect(await count()).toBe(before);
  });
});

describe("photos and publishing", () => {
  const publicPhotos = async () => (await fromCms(payload)).community.filter((p) => p.confirmed).length;
  test("withdrawing permission takes the photo off every page and closes its address", async () => {
    const doc = (await payload.find({ collection: "momentos", where: { "publicacao.aprovado": { equals: true } }, limit: 1, overrideAccess: true })).docs[0];
    const media = doc.foto as { id: number; url: string };
    const path = media.url.replace("/api", "");
    const before = await publicPhotos();
    expect((await call("GET", path)).status).toBe(200);
    await call("PATCH", `/media/${media.id}`, c.editor, { permissao: "retirada" });
    expect(await publicPhotos()).toBe(before - 1);
    expect((await call("GET", path)).status).toBe(403);
    // Children need the guardians' written permission too.
    await call("PATCH", `/media/${media.id}`, c.editor, { permissao: "concedida", menores: true });
    expect([await publicPhotos(), (await call("GET", path)).status]).toEqual([before - 1, 403]);
    await call("PATCH", `/media/${media.id}`, c.editor, { autorizacaoResponsaveis: true });
    expect([await publicPhotos(), (await call("GET", path)).status]).toEqual([before, 200]);
    await call("PATCH", `/media/${media.id}`, c.editor, { menores: false });
  });
  test("checked and approved are both needed, and dates are respected", async () => {
    const base = { titulo: "Teste", slug: "teste", tipo: "evento", texto: "x", inicio: "2027-02-01T15:00:00Z", fim: "2027-02-01T17:00:00Z" };
    const seen = async (at: string) => { const now = new Date(at); return resolveChurch(await fromCms(payload, now), "public", "pt", now).events.length; };
    const r = await call("POST", "/eventos", c.editor, { ...base, publicacao: { conferido: true, aprovado: false } });
    expect(await seen("2027-01-30T00:00:00Z")).toBe(0);
    await call("PATCH", `/eventos/${r.json.doc.id}`, c.editor, { publicacao: { conferido: true, aprovado: true, de: "2027-01-20T00:00:00Z" } });
    expect([await seen("2027-01-10T00:00:00Z"), await seen("2027-01-30T00:00:00Z"), await seen("2027-02-01T17:00:01Z")]).toEqual([0, 1, 0]);
  });
  test("YouTube links are checked and reduced to the video", async () => {
    const r = await call("PATCH", "/mensagens/1", c.editor, { video: "https://youtu.be/tS68RZPf0oQ?t=5" });
    expect(r.json.doc.video).toBe("tS68RZPf0oQ");
    for (const video of ["https://evil.example/watch?v=tS68RZPf0oQ", "javascript:alert(1)"]) expect((await call("PATCH", "/mensagens/1", c.editor, { video })).status).toBe(400);
  });
  test("forms open only after the privacy text is approved", async () => {
    const open = async () => (await fromCms(payload)).forms.prayer.confirmed;
    await call("POST", "/globals/formularios", c.owner, { oracao: true });
    expect(await open()).toBe(false);
    await call("POST", "/globals/formularios", c.owner, { privacidadeAprovada: true });
    expect(await open()).toBe(true);
  });
});
