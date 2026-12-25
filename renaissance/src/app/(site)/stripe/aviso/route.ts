import { after } from "next/server";
import { hasDatabase } from "@/cms/load";
import { onEvent } from "@/cms/gifts";
import { sendReceipts } from "@/cms/ledger";
import { stripe, stripeReady } from "@/cms/stripe";
import { cms, reply } from "@/lib/request";

/** Stripe calls here. Without its signature the notice is refused. Any failure answers 500, and Stripe tries again for days. */
export async function POST(request: Request) {
  if (!stripeReady() || !hasDatabase()) return reply(404);
  const body = await request.text();
  let event;
  try { event = stripe().webhooks.constructEvent(body, request.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!); } catch { return reply(400); }
  try {
    const payload = await cms();
    await onEvent(payload, event);
    after(() => sendReceipts(payload).catch(() => payload.logger.error("Receipts could not be sent now")));
    return reply(200, { received: true });
  } catch (e) {
    console.error(`stripe notice failed: ${event.type}: ${(e as { code?: string }).code ?? (e instanceof Error ? e.name : "unknown")}`);
    return reply(500);
  }
}
