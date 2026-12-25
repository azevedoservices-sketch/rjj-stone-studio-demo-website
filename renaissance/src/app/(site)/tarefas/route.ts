import { same } from "@/cms/crypto";
import { hasDatabase } from "@/cms/load";
import { sendReceipts } from "@/cms/ledger";
import { runTasks } from "@/cms/submit";

/** Called on a timer: curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://site/tarefas */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !hasDatabase() || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return new Response("Not found", { status: 404 });
  const [{ getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
  const payload = await getPayload({ config });
  const tasks = await runTasks(payload);
  return Response.json({ ...tasks, receipts: await sendReceipts(payload) });
}
