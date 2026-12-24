import { createHash, timingSafeEqual } from "node:crypto";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** /preview?chave=SECRET opens the private preview. /preview?sair=1 leaves it. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const draft = await draftMode();
  if (params.has("sair")) {
    draft.disable();
    redirect("/pt");
  }
  const secret = process.env.PREVIEW_SECRET;
  if (!secret || !timingSafeEqual(digest(params.get("chave") ?? ""), digest(secret))) {
    return new Response("Not found", { status: 404 });
  }
  draft.enable();
  redirect("/pt");
}
