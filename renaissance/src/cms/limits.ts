import { sql } from "@payloadcms/db-postgres";
import type { BasePayload } from "payload";
import { fingerprint } from "./crypto";

/** Counts in the database, so the limit holds across servers and restarts. Only a one-way mark is kept. */
export async function tooMany(payload: BasePayload, what: string, who: string, max: number, minutes: number) {
  const slot = Math.floor(Date.now() / (minutes * 60_000));
  const key = fingerprint(`${what}|${who}|${slot}`);
  const until = new Date((slot + 1) * minutes * 60_000).toISOString();
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: { total: string }[] }> } }).drizzle;
  const { rows } = await db.execute(sql`insert into limites (chave, total, ate, updated_at, created_at) values (${key}, 1, ${until}, now(), now())
    on conflict (chave) do update set total = limites.total + 1 returning total`);
  return Number(rows[0].total) > max;
}
