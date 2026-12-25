import Stripe from "stripe";

/** Card details are typed on Stripe's own page and never reach this site. */
export const stripeReady = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
let client: Stripe | null = null;
export function stripe() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is missing");
  // A stand-in for Stripe, for tests only. It is refused with a real key.
  const fake = process.env.STRIPE_TEST_SERVER;
  if (fake && !key.startsWith("sk_test_")) throw new Error("STRIPE_TEST_SERVER needs a test key");
  const u = fake ? new URL(fake) : null;
  client = new Stripe(key, { maxNetworkRetries: 2, timeout: 12_000, telemetry: false, ...(u ? { host: u.hostname, port: Number(u.port), protocol: "http" as const } : {}) });
  return client;
}
export const isTestMode = () => !(process.env.STRIPE_SECRET_KEY ?? "").includes("_live_");
