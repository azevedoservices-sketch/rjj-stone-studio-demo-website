// A stand-in for Stripe, for tests. It keeps state, answers the calls the site makes, shows a payment page and signs its notices like Stripe does.
import { createServer, type IncomingMessage } from "node:http";
import Stripe from "stripe";

export const KEY = "sk_test_fake", WHSEC = "whsec_fake";
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const signer = new Stripe(KEY);
let n = 0;
const id = (p: string) => `${p}_test${String(++n).padStart(10, "0")}${Math.random().toString(36).slice(2, 10)}`;
const now = () => Math.floor(Date.now() / 1000);

export const signed = (event: object, secret = WHSEC) => { const payload = JSON.stringify({ id: id("evt"), object: "event", api_version: Stripe.API_VERSION, ...event }); return { payload, header: signer.webhooks.generateTestHeaderString({ payload, secret }) }; };
/** a[b][0][c]=1 becomes { a: { b: [{ c: "1" }] } } */
function parse(q: string) {
  const out: Any = {};
  for (const [k, v] of new URLSearchParams(q)) { const path = k.split(/[[\]]+/).filter(Boolean); let at = out; path.forEach((p, i) => { if (i === path.length - 1) at[p] = v; else at = at[p] ??= /^\d+$/.test(path[i + 1]) ? [] : {}; }); }
  return out;
}
export function fakeStripe() {
  const db: Record<string, Any> = {};
  const keys = new Map<string, Any>();
  const calls: { path: string; body: Any }[] = [];
  const put = (o: Any) => (db[o.id] = o);
  const list = (data: Any[]) => ({ object: "list", data, has_more: false, url: "/" });
  const all = (object: string) => Object.values(db).filter((o) => o.object === object);
  const charge = (intent: string, amount: number, at: number, type = "card") => put({ id: id("ch"), object: "charge", amount, amount_refunded: 0, disputed: false, created: at, payment_intent: intent, payment_method_details: { type } });
  const intent = (amount: number, metadata: Any, at: number, type?: string) => { const pi = put({ id: id("pi"), object: "payment_intent", amount, created: at, metadata, latest_charge: null }); pi.latest_charge = charge(pi.id, amount, at, type).id; return pi; };
  const sum = (s: Any) => s.line_items.reduce((t: number, l: Any) => t + Number(l.price_data.unit_amount) * Number(l.quantity), 0);

  function bill(sub: string, at = now()) {
    const s = db[sub], pi = intent(s.amount, {}, at);
    const inv = put({ id: id("in"), object: "invoice", status: "paid", amount_paid: s.amount, created: at, customer: s.customer, customer_name: db[s.customer].name, customer_email: db[s.customer].email, status_transitions: { paid_at: at }, parent: { type: "subscription_details", subscription_details: { subscription: sub, metadata: s.metadata } } });
    inv.payments = list([put({ id: id("inpay"), object: "invoice_payment", invoice: inv.id, status: "paid", payment: { type: "payment_intent", payment_intent: pi.id } })]);
    return inv;
  }
  /** What a person does on Stripe's page. Returns the notice that Stripe would send. */
  function pay(session: string, { at = now(), type = "card", clears = true } = {}) {
    const s = db[session];
    if (s.status === "complete") throw new Error("already paid");
    s.status = "complete"; s.payment_status = clears ? "paid" : "unpaid";
    s.customer_details = { name: "Carla Pagadora", email: s.customer_email ?? "Carla@Example.com" };
    if (s.mode === "payment") s.payment_intent = intent(s.amount_total, s.payment_intent_data?.metadata ?? {}, at, type).id;
    else {
      s.customer = put({ id: id("cus"), object: "customer", ...s.customer_details }).id;
      const sub = put({ id: id("sub"), object: "subscription", status: "active", customer: s.customer, metadata: s.subscription_data.metadata, amount: s.amount_total, cancel_at_period_end: false, cancel_at: null, items: list(s.line_items.map((l: Any) => ({ quantity: Number(l.quantity), current_period_end: at + 30 * 86400, price: { unit_amount: Number(l.price_data.unit_amount) } }))) });
      s.subscription = sub.id; s.invoice = bill(sub.id, at).id;
    }
    return { type: "checkout.session.completed", data: { object: { id: s.id, object: "checkout.session" } } };
  }
  const chargeOf = (key: string): Any => { const o = db[key]; const pi = o.object === "invoice" ? o.payments.data[0].payment.payment_intent : o.object === "checkout.session" ? (o.payment_intent ?? db[o.invoice].payments.data[0].payment.payment_intent) : key; return db[db[pi].latest_charge]; };
  const refund = (key: string, amount: number) => { const c = chargeOf(key); c.amount_refunded += amount; return { type: "charge.refunded", data: { object: { id: c.id, object: "charge" } } }; };
  const dispute = (key: string, status: string) => { const c = chargeOf(key); c.disputed = true; const d = all("dispute").find((x) => x.charge === c.id) ?? put({ id: id("dp"), object: "dispute", charge: c.id }); d.status = status; return { type: /won|lost/.test(status) ? "charge.dispute.closed" : "charge.dispute.created", data: { object: { id: d.id, object: "dispute", charge: c.id } } }; };

  const inside = (o: Any, path: string[]): Any => { const [k, ...rest] = path; if (!k || o?.[k] == null) return o; const v = typeof o[k] === "string" ? db[o[k]] : o[k]; return { ...o, [k]: inside(v, rest) }; };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://x"), body = req.method === "POST" ? parse(await read(req)) : parse(url.search);
    const json = (o: Any | undefined, status = 200) => { res.writeHead(o ? status : 404, { "content-type": "application/json" }); res.end(JSON.stringify(o ?? { error: { type: "invalid_request_error", code: "resource_missing", message: "none" } })); };
    const send = (text: string, status = 200, headers = {}) => { res.writeHead(status, { "content-type": "text/html; charset=utf-8", ...headers }); res.end(text); };
    const base = `http://${req.headers.host}`;
    const m = url.pathname.match(/^\/pay\/(\w+)$/);
    if (m && req.method === "GET") return send(`<title>Stripe</title><h1>${db[m[1]].amount_total}</h1><form method="post"><button>Pay</button></form><a href="${db[m[1]].cancel_url}">Back</a>`);
    if (m) {
      const event = pay(m[1]), to = process.env.STRIPE_FAKE_NOTIFY;
      if (to) { const s = signed(event); await fetch(to, { method: "POST", body: s.payload, headers: { "stripe-signature": s.header } }); }
      return send("", 303, { location: db[m[1]].success_url.replace("{CHECKOUT_SESSION_ID}", m[1]) });
    }
    if (url.pathname === "/portal") return send("<title>Portal</title><h1>Portal</h1>");
    if (url.pathname === "/ready") return send("ok");
    if (req.headers.authorization !== `Bearer ${KEY}`) return json({ error: { type: "authentication_error", message: "key" } }, 401);
    const path = url.pathname.replace(/^\/v1\//, "");
    calls.push({ path, body });
    const again = req.headers["idempotency-key"] as string | undefined;
    if (req.method === "POST" && again && keys.has(again)) return json(keys.get(again));
    if (req.method === "POST" && path === "checkout/sessions") {
      const s = put({ ...body, id: id("cs"), object: "checkout.session", status: "open", payment_status: "unpaid", amount_total: sum(body), customer: null, payment_intent: null, invoice: null });
      s.url = `${base}/pay/${s.id}`;
      if (again) keys.set(again, s);
      return json(s);
    }
    if (req.method === "POST" && path === "billing_portal/sessions") return json(db[body.customer] && { id: id("bps"), object: "billing_portal.session", url: `${base}/portal` });
    if (path === "checkout/sessions") return json(list(all("checkout.session").filter((s) => s.payment_intent === body.payment_intent)));
    if (path === "disputes") return json(list(all("dispute").filter((d) => d.charge === body.charge)));
    if (path === "invoice_payments") return json(list(all("invoice_payment").filter((p) => p.payment.payment_intent === body.payment.payment_intent)));
    let o = db[path.split("/").at(-1)!];
    for (const e of Object.values(body.expand ?? {}) as string[]) o = o && inside(o, e.split("."));
    return json(o);
  });
  return { server, db, calls, pay, bill, refund, dispute, put, listen: (port = 0) => new Promise<number>((r) => server.listen(port, "127.0.0.1", () => r((server.address() as { port: number }).port))) };
}
const read = async (req: IncomingMessage) => { let s = ""; for await (const c of req) s += c; return s; };
