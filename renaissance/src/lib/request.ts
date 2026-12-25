import "server-only";
import type { BasePayload } from "payload";

export const reply = (status: number, body: object = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
/** Only this site's own pages may send, and only JSON. */
export async function ownJson(request: Request, max = 4000): Promise<Record<string, unknown> | Response> {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host") || !request.headers.get("content-type")?.startsWith("application/json")) return reply(403);
  const text = await request.text();
  if (text.length > max) return reply(413);
  try { const data: unknown = JSON.parse(text); return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : reply(400); } catch { return reply(400); }
}
/** The last entry is written by our own host. Earlier ones can be made up by the sender. */
export const sender = (h: Headers) => h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
export async function cms(): Promise<BasePayload> {
  const [{ getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
  return getPayload({ config });
}
export const pdf = (body: Buffer, name: string) => new Response(new Uint8Array(body), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
