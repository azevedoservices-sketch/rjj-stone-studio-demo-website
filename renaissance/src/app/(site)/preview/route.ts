import { createHash, timingSafeEqual } from "node:crypto";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { allowed } from "@/cms/access";
import { hasDatabase } from "@/cms/load";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** Someone signed in to the admin, with the second step done when their role needs it. */
async function isStaff(request: Request) {
  if (!hasDatabase()) return false;
  const [{ createLocalReq, getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: request.headers });
  return user ? allowed(await createLocalReq({ user }, payload), "owner", "editor", "pastoral", "viewer") : false;
}

/** /preview?chave=SECRET opens the private preview. /preview?sair=1 leaves it. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const draft = await draftMode();
  if (params.has("sair")) {
    draft.disable();
    redirect("/pt");
  }
  const secret = process.env.PREVIEW_SECRET;
  const key = Boolean(secret) && timingSafeEqual(digest(params.get("chave") ?? ""), digest(secret!));
  if (!key && !(await isStaff(request))) {
    return new Response("Not found", { status: 404 });
  }
  draft.enable();
  redirect("/pt");
}
