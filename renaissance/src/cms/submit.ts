import type { BasePayload } from "payload";
import { checkConnect, checkPrayer, cleanConnect, cleanPrayer } from "@/lib/submissions";
import { LANGS } from "@/lib/routes";
import { tooMany } from "./limits";

export type Kind = "conexao" | "oracao";
type Result = { status: number; body: { saved: boolean; problems?: object } };

/** "saved: true" is only ever returned after the database accepted the record. */
export async function submit(payload: BasePayload, kind: Kind, raw: Record<string, unknown>, who: string, days: number): Promise<Result> {
  const key = typeof raw.key === "string" && /^[0-9a-f-]{36}$/.test(raw.key) ? raw.key : null;
  if (!key) return { status: 400, body: { saved: false } };
  // Bots fill the hidden field or answer instantly. They are refused, never told "saved".
  if (raw.site || !(Number(raw.seconds) >= 2)) return { status: 400, body: { saved: false } };
  if (await tooMany(payload, kind, who, 6, 15)) return { status: 429, body: { saved: false } };

  const collection = kind === "conexao" ? "contatos" : "oracoes";
  const exists = async () => (await payload.count({ collection, where: { chave: { equals: key } }, overrideAccess: true })).totalDocs > 0;
  const idioma = LANGS.find((l) => l === raw.lang) ?? "pt";
  if (kind === "conexao") {
    const v = cleanConnect(raw);
    const problems = checkConnect(v);
    if (Object.keys(problems).length) return { status: 422, body: { saved: false, problems } };
    if (await exists()) return { status: 200, body: { saved: true } };
    const phone = v.way === "telefone";
    try {
      await payload.create({ collection: "contatos", overrideAccess: true, context: { quiet: true }, data: { nome: v.name, interesses: v.interests, forma: v.way, contato: v.contact, mensagem: v.extra, sms: phone && v.sms, whatsapp: phone && v.whatsapp, idioma, chave: key } });
    } catch (e) { if (!(await exists())) throw e; }
  } else {
    const v = cleanPrayer(raw);
    const problems = checkPrayer(v);
    if (Object.keys(problems).length) return { status: 422, body: { saved: false, problems } };
    if (await exists()) return { status: 200, body: { saved: true } };
    try {
      await payload.create({ collection: "oracoes", overrideAccess: true, context: { quiet: true }, data: { pedido: v.text, resposta: v.reply, nome: v.name, contato: v.contact, idioma, apagarEm: new Date(Date.now() + days * 86_400_000).toISOString(), chave: key } });
    } catch (e) { if (!(await exists())) throw e; }
  }
  // The person's record is safe by now. A failed notice waits in the queue and never undoes it.
  await payload.create({ collection: "avisos-equipe", overrideAccess: true, data: { tipo: kind, situacao: "na fila", tentativas: 0, proxima: new Date().toISOString() } }).catch(() => payload.logger.error("Could not queue a staff notice"));
  return { status: 200, body: { saved: true } };
}

const SUBJECT: Record<string, string> = { conexao: "Novo cartão de conexão", oracao: "Novo pedido de oração" };
/** Runs every few minutes: deletes expired prayers, sends waiting notices, clears old counters. */
export async function runTasks(payload: BasePayload, now = new Date()) {
  const gone = await payload.delete({ collection: "oracoes", where: { apagarEm: { less_than_equal: now.toISOString() } }, overrideAccess: true, context: { quiet: true } });
  await payload.delete({ collection: "limites", where: { ate: { less_than: now.toISOString() } }, overrideAccess: true, context: { quiet: true } });
  const { emails } = await payload.findGlobal({ slug: "formularios", overrideAccess: true });
  const waiting = await payload.find({ collection: "avisos-equipe", where: { and: [{ situacao: { equals: "na fila" } }, { proxima: { less_than_equal: now.toISOString() } }] }, limit: 50, overrideAccess: true });
  let sent = 0, failed = 0;
  const ready = Boolean(process.env.SMTP_HOST && emails?.length);
  if (ready) for (const n of waiting.docs) {
    const tries = (n.tentativas ?? 0) + 1;
    try {
      await payload.sendEmail({ to: emails!, subject: SUBJECT[n.tipo ?? ""] ?? "Novo aviso", text: `Há um novo registro para ler. Entre no painel com a sua conta: ${process.env.SITE_URL ?? ""}/admin\n\nPor segurança, este e-mail não mostra o conteúdo.` });
      await payload.update({ collection: "avisos-equipe", id: n.id, overrideAccess: true, data: { situacao: "enviado", tentativas: tries, erro: "" } });
      sent++;
    } catch (e) {
      const code = (e as { code?: string }).code ?? "erro";
      await payload.update({ collection: "avisos-equipe", id: n.id, overrideAccess: true, data: { situacao: tries >= 8 ? "falhou" : "na fila", tentativas: tries, erro: code, proxima: new Date(now.getTime() + 2 ** tries * 60_000).toISOString() } });
      failed++;
    }
  }
  return { deletedPrayers: gone.docs.length, sent, failed, waiting: ready ? 0 : waiting.docs.length };
}
