import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** AES-256-GCM. A stolen database or backup shows nothing without DATA_KEY. */
const key = () => {
  const secret = process.env.DATA_KEY;
  if (!secret || secret.length < 32) throw new Error("DATA_KEY is missing or shorter than 32 characters");
  return createHash("sha256").update(secret).digest();
};
export const hasKey = () => (process.env.DATA_KEY ?? "").length >= 32;

export function seal(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `v1.${Buffer.concat([iv, c.getAuthTag(), body]).toString("base64")}`;
}
export function open(sealed: string) {
  const raw = Buffer.from(sealed.slice(3), "base64");
  const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
/** Someone could type "v1." themselves, so only text this key can open counts as sealed. */
export function isSealed(text: string) {
  if (!text.startsWith("v1.")) return false;
  try { open(text); return true; } catch { return false; }
}
/** One way, so an address never reaches the database. */
export const fingerprint = (text: string) => createHmac("sha256", key()).update(text).digest("base64url").slice(0, 32);
export const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/* Two-step codes, RFC 6238: six digits, thirty seconds. */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  let bits = "";
  for (const b of randomBytes(20)) bits += b.toString(2).padStart(8, "0");
  return bits.match(/.{5}/g)!.map((x) => ALPHABET[parseInt(x, 2)]).join("");
}
export function totp(secret: string, counter: number) {
  const bits = [...secret].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  const bytes = Buffer.from(bits.match(/.{8}/g)!.map((x) => parseInt(x, 2)));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", bytes).update(message).digest();
  const at = h[19] & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Returns the counter that matched, so the same code can never be used twice. */
export function checkTotp(secret: string, code: string, last: number, now = Date.now()) {
  const current = Math.floor(now / 30_000);
  for (const c of [current, current - 1, current + 1]) if (c > last && same(totp(secret, c), code)) return c;
  return null;
}
