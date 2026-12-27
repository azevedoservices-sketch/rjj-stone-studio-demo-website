import { LANGS, type Lang } from "./routes";

/** One set of rules for giving, used in the browser for quick feedback and on the server for real. Money is always whole cents. */
export const RHYTHMS = ["once", "week", "fortnight", "month"] as const;
export type Rhythm = (typeof RHYTHMS)[number];
export const MIN = 100, MAX = 2_500_000;
export const QUICK = [2500, 5000, 10000, 25000];
/** The stops of the ruler. Any other amount can be typed. */
export const STOPS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1500, 2000, 2500, 5000].map((d) => d * 100);
/** The amount chosen on the home page travels in the address, in whole dollars. Anything else is ignored. */
export const startAmount = (v: unknown) => (typeof v === "string" && /^[1-9]\d{0,4}$/.test(v) && Number(v) * 100 <= MAX ? v : "");

/** "Obrigado, {name}." without the name when the payment came without one. */
export const greet = (text: string, name: string) => (name && name !== "-" ? text.replace("{name}", name) : text.replace(", {name}", ""));

/** "oferta" is a gift. "pagamento" buys something, such as a retreat, and never gets a donation receipt. */
export type Fund = { id: string; name: string; kind: "oferta" | "pagamento"; price?: number };
export type GiftInput = { fund: string; amount: number; rhythm: Rhythm; fees: boolean; name: string; email: string };
export type GiftProblem = "required" | "choose" | "low" | "high" | "emailBad" | "tooLong";
export type GiftProblems = Partial<Record<keyof GiftInput, GiftProblem>>;

/** "1.234,56", "1,234.56", "50" and "50,5" all mean what the person meant. Anything unclear is refused, never guessed. */
export function toCents(text: string): number | null {
  const t = text.replace(/[\s$]/g, "");
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const m = t.match(/^(.*?)(?:[.,](\d{1,2}))?$/)!;
  const whole = m[1];
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(whole) || (whole.includes(".") && whole.includes(","))) return null;
  // "1.234.56" would use one mark for two jobs.
  if (m[2] && /[.,]/.test(whole) && whole.match(/[.,]/)![0] === t.at(-1 - m[2].length)) return null;
  const cents = Number(whole.replace(/\D/g, "")) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0);
  return Number.isSafeInteger(cents) ? cents : null;
}
/** What to add so that the church receives the whole gift after the card fee. */
export const feeFor = (amount: number, percent: number, fixed: number) => (percent > 0 || fixed > 0 ? Math.ceil((amount + fixed) / (1 - percent / 100)) - amount : 0);

const str = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
export const normalEmail = (v: string) => v.trim().toLowerCase();
export const isEmail = (v: string) => v.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const cleanGift = (v: Record<string, unknown>): GiftInput => ({
  fund: str(v.fund), amount: typeof v.amount === "number" && Number.isSafeInteger(v.amount) ? v.amount : 0,
  rhythm: RHYTHMS.find((r) => r === v.rhythm) ?? "once", fees: v.fees === true, name: str(v.name), email: normalEmail(str(v.email)),
});
export function checkGift(v: GiftInput, funds: Fund[]): GiftProblems {
  const p: GiftProblems = {};
  const fund = funds.find((f) => f.id === v.fund);
  if (!fund) p.fund = "choose";
  if (!v.amount) p.amount = "required"; else if (v.amount < MIN) p.amount = "low"; else if (v.amount > MAX) p.amount = "high";
  if (fund?.price && v.amount !== fund.price) p.amount = "choose";
  if (fund?.kind === "pagamento" && v.rhythm !== "once") p.rhythm = "choose";
  if (!v.name) p.name = "required"; else if (v.name.length > 120) p.name = "tooLong";
  if (!v.email) p.email = "required"; else if (!isEmail(v.email)) p.email = "emailBad";
  return p;
}

const LOCALES: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es-US" };
/** Dollars everywhere. In Portuguese the mark is written out, because $ alone could be read as reais. */
export const money = (cents: number, lang: Lang = "pt") => `${lang === "pt" ? "US$\u00a0" : "$"}${new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)}`;
/** Always the church's own calendar: a gift at 11 PM on December 31 belongs to that year. */
export const giftDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
export const giftDate = (iso: string, lang: Lang) => new Intl.DateTimeFormat(LOCALES[lang], { timeZone: "America/New_York", day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
export const receiptNumber = (id: number | string, iso: string) => `RC-${giftDay(iso).slice(0, 4)}-${String(id).padStart(6, "0")}`;
export const asLang = (v: unknown): Lang => LANGS.find((l) => l === v) ?? "pt";

export type GiftState = "paga" | "parcial" | "reembolsada" | "contestada" | "anulada";
/** What the public, the receipt and the email may know about one gift. */
export type Gift = { id: number; number: string; date: string; name: string; email: string; cents: number; refunded: number; fund: string; kind: Fund["kind"]; way: string; rhythm: Rhythm; state: GiftState; lang: Lang; token: string };
export const net = (g: Pick<Gift, "cents" | "refunded" | "state">) => (g.state === "anulada" || g.state === "contestada" || g.state === "reembolsada" ? 0 : g.cents - g.refunded);
