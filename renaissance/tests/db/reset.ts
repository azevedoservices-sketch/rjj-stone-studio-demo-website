import { sql } from "@payloadcms/db-postgres";
import type { BasePayload } from "payload";

/** Empties a test database and builds it again from the migrations. Refuses any other. */
export async function reset(payload: BasePayload) {
  if (!/test/.test(new URL(process.env.DATABASE_URI!).pathname)) throw new Error("This is not a test database");
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle;
  await db.execute(sql`drop schema public cascade`);
  await db.execute(sql`create schema public`);
  await payload.db.migrate({ migrations: (await import("@/migrations")).migrations as never });
}
