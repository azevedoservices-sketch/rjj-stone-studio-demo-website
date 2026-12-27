/** One set of rules, used in the browser for quick feedback and on the server for real. */
export const LIMITS = { name: 120, contact: 160, extra: 1500, text: 4000 };
export const INTERESTS = ["visita", "conhecer", "jesus", "servir"] as const;
export const WAYS = ["telefone", "email"] as const;

export type ConnectInput = { adult: boolean; interests: string[]; name: string; way: string; contact: string; extra: string; sms: boolean; whatsapp: boolean; privacy: boolean };
export type PrayerInput = { adult: boolean; text: string; reply: boolean; name: string; contact: string };
export type Problem = "required" | "choose" | "contactBad" | "tooLong";
export type Problems<T> = Partial<Record<keyof T, Problem>>;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const email = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const phone = (v: string) => /^[+()\d\s.-]+$/.test(v) && v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15;

export const cleanConnect = (v: { [K in keyof ConnectInput]?: unknown }): ConnectInput => ({
  adult: v.adult === true, interests: Array.isArray(v.interests) ? v.interests.filter((i): i is string => INTERESTS.includes(i)) : [],
  name: str(v.name), way: str(v.way), contact: str(v.contact), extra: str(v.extra), sms: v.sms === true, whatsapp: v.whatsapp === true, privacy: v.privacy === true,
});
export const cleanPrayer = (v: { [K in keyof PrayerInput]?: unknown }): PrayerInput => {
  const reply = v.reply === true;
  // The name and contact are only asked, and only kept, when the person wants an answer.
  return { adult: v.adult === true, text: str(v.text), reply, name: reply ? str(v.name) : "", contact: reply ? str(v.contact) : "" };
};

export function checkConnect(v: ConnectInput): Problems<ConnectInput> {
  const p: Problems<ConnectInput> = {};
  if (!v.adult) p.adult = "required";
  if (v.interests.length === 0) p.interests = "choose";
  if (!v.name) p.name = "required"; else if (v.name.length > LIMITS.name) p.name = "tooLong";
  if (!(WAYS as readonly string[]).includes(v.way)) p.way = "choose";
  if (!v.contact) p.contact = "required"; else if (v.contact.length > LIMITS.contact) p.contact = "tooLong";
  else if (v.way === "email" ? !email(v.contact) : !phone(v.contact)) p.contact = "contactBad";
  if (v.extra.length > LIMITS.extra) p.extra = "tooLong";
  if (!v.privacy) p.privacy = "required";
  return p;
}
export function checkPrayer(v: PrayerInput): Problems<PrayerInput> {
  const p: Problems<PrayerInput> = {};
  if (!v.adult) p.adult = "required";
  if (!v.text) p.text = "required"; else if (v.text.length > LIMITS.text) p.text = "tooLong";
  if (v.name.length > LIMITS.name) p.name = "tooLong";
  if (v.reply) {
    if (!v.contact) p.contact = "required"; else if (v.contact.length > LIMITS.contact) p.contact = "tooLong";
    else if (!email(v.contact) && !phone(v.contact)) p.contact = "contactBad";
  }
  return p;
}
