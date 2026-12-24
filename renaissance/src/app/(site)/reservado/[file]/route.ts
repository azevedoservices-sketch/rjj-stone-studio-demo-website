import { readFile } from "node:fs/promises";
import path from "node:path";
import { draftMode } from "next/headers";
import { hasDatabase } from "@/cms/load";

/** Photos still waiting for permission. Only the private preview can open them, and git never holds them. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!(await draftMode()).isEnabled || !/^[\w-]+\.webp$/.test(file)) return new Response("Not found", { status: 404 });
  for (const dir of [path.join(process.cwd(), "private", "fotos"), ...(hasDatabase() ? [path.resolve(process.env.MEDIA_DIR || "media")] : [])]) {
    const body = await readFile(path.join(dir, file)).catch(() => null);
    if (body) return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
  }
  return new Response("Not found", { status: 404 });
}
