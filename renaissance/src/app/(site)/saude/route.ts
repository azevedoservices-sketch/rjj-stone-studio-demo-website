import { hasDatabase, loadChurch } from "@/cms/load";

export const dynamic = "force-dynamic";
/** For an uptime monitor. Says whether the site can read its data, and nothing else. */
export async function GET() {
  try {
    await loadChurch();
    return Response.json({ ok: true, database: hasDatabase() });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
