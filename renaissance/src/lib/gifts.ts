import "server-only";
import { headers } from "next/headers";
import { giftsOf, readGiftKey, recordSession, repeating, toGift } from "@/cms/gifts";
import { tooMany } from "@/cms/limits";
import { hasDatabase } from "@/cms/load";
import { stripeReady } from "@/cms/stripe";
import type { Gift } from "./giving";
import { cms, sender } from "./request";

/** After paying. Asks Stripe directly, so the receipt is ready even when Stripe's notice is late. */
export async function giftAfterPaying(session: string | null): Promise<Gift | "waiting" | null> {
  if (!session || !/^cs_[A-Za-z0-9_]{8,200}$/.test(session) || !hasDatabase() || !stripeReady()) return null;
  try {
    const payload = await cms();
    if (await tooMany(payload, "recibo", sender(await headers()), 300, 15)) return null;
    return await recordSession(payload, session);
  } catch (e) {
    console.error(`receipt page: ${(e as { code?: string }).code ?? "unknown"}`);
    return null;
  }
}
export type Mine = { key: string; gifts: Gift[]; repeating: Awaited<ReturnType<typeof repeating>> };
/** null means that the link expired or was never real. */
export async function myGifts(key: string): Promise<Mine | null> {
  const mark = hasDatabase() ? readGiftKey(key) : null;
  if (!mark) return null;
  const docs = await giftsOf(await cms(), mark);
  return { key, gifts: docs.map(toGift), repeating: stripeReady() ? await repeating(docs) : [] };
}
