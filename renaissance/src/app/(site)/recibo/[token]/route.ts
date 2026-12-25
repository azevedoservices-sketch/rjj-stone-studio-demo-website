import { giftByToken } from "@/cms/gifts";
import { issuer } from "@/cms/ledger";
import { hasDatabase } from "@/cms/load";
import { receiptPdf } from "@/cms/pdf";
import { cms, pdf, reply } from "@/lib/request";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!hasDatabase()) return reply(404);
  const payload = await cms();
  const gift = await giftByToken(payload, (await params).token);
  return gift ? pdf(await receiptPdf(gift, await issuer(payload)), gift.number) : reply(404);
}
