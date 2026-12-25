import { giftsOf, readGiftKey, toGift } from "@/cms/gifts";
import { issuer } from "@/cms/ledger";
import { hasDatabase } from "@/cms/load";
import { yearPdf } from "@/cms/pdf";
import { asLang, giftDay } from "@/lib/giving";
import { cms, pdf, reply } from "@/lib/request";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const mark = hasDatabase() ? readGiftKey(q.get("chave") ?? "") : null;
  const year = Number(q.get("ano"));
  if (!mark || !Number.isInteger(year)) return reply(404);
  const payload = await cms();
  const all = (await giftsOf(payload, mark)).map(toGift);
  const list = all.filter((g) => giftDay(g.date).startsWith(`${year}-`));
  return list.length ? pdf(await yearPdf(year, list[0].name, list, asLang(q.get("lang")), await issuer(payload)), `renaissance-${year}`) : reply(404);
}
