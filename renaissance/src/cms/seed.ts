import { existsSync } from "node:fs";
import path from "node:path";
import type { BasePayload } from "payload";
import { church } from "@/content/church";
import type { Fact, Photo, Text } from "@/lib/facts";

const LANGS = ["en", "es"] as const;
const one = (t: Text, l: "pt" | "en" | "es") => (typeof t === "string" ? t : t[l]);
const quiet = { quiet: true };

/** Copies src/content/church.ts into an empty database. Never touches one that already has content. */
export async function seed(payload: BasePayload, account?: { email: string; password: string }) {
  if (account && (await payload.count({ collection: "users", overrideAccess: true })).totalDocs === 0) {
    await payload.create({ collection: "users", overrideAccess: true, context: quiet, data: { email: account.email, password: account.password, roles: ["owner"] } });
  }
  if ((await payload.count({ collection: "cultos", overrideAccess: true })).totalDocs > 0) return "already filled";

  type Slug = "media" | "perguntas" | "passos";
  const translate = async (collection: Slug, id: number, fields: Record<string, Text | undefined>) => {
    for (const locale of LANGS) {
      const data = Object.fromEntries(Object.entries(fields).flatMap(([k, v]) => { const s = v && typeof v !== "string" ? one(v, locale) : undefined; return s ? [[k, s]] : []; }));
      if (Object.keys(data).length) await payload.update({ collection, id, locale, data, overrideAccess: true, context: quiet });
    }
  };
  const files = new Map<string, number>();
  const upload = async (p: Photo, granted: boolean) => {
    const known = files.get(p.src);
    if (known) return known;
    const doc = await payload.create({
      collection: "media", filePath: p.src.startsWith("/reservado/") ? path.join(process.cwd(), "private", "fotos", path.basename(p.src)) : path.join(process.cwd(), "public", p.src), overrideAccess: true, context: quiet, locale: "pt",
      data: { alt: one(p.alt, "pt")!, permissao: granted ? "concedida" : "pendente", notaPermissao: granted ? "Publicada pela igreja no YouTube ou no Instagram" : "Falta a permissão de quem aparece" },
    });
    await translate("media", doc.id, { alt: p.alt });
    files.set(p.src, doc.id);
    return doc.id;
  };
  const approval = (f: Fact<unknown>) => ({ conferido: f.confirmed, aprovado: f.confirmed });

  const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  for (const s of church.services.value ?? []) await payload.create({ collection: "cultos", overrideAccess: true, context: quiet, data: { nome: `${DAYS[s.weekday]}, ${s.start}`, slug: s.id, dia: String(s.weekday) as "0", hora: s.start, confirmado: church.services.confirmed } });
  for (const [i, f] of church.messages.entries()) {
    const m = f.value!;
    await payload.create({ collection: "mensagens", overrideAccess: true, context: quiet, data: { titulo: m.title, slug: m.slug, ordem: (i + 1) * 10, pregador: m.speaker, serie: m.series, video: m.videoId, duracao: m.duration, foto: await upload(m.photo, true), foco: m.photo.focus, publicacao: approval(f) } });
  }
  // The photo and its permission stay separate: approving the page never grants a person's permission.
  for (const [i, { f, inicio }] of [...church.community.map((f) => ({ f, inicio: false })), ...church.collage.map((f) => ({ f, inicio: true }))].entries()) if (f.confirmed || existsSync(path.join(process.cwd(), "private", "fotos", path.basename(f.value!.src)))) await payload.create({ collection: "momentos", overrideAccess: true, context: quiet, data: { inicio, foto: await upload(f.value!, f.confirmed), foco: f.value!.focus, ordem: (i + 1) * 10, publicacao: approval(f) } });
  for (const [i, q] of church.questions.entries()) {
    const doc = await payload.create({ collection: "perguntas", overrideAccess: true, context: quiet, locale: "pt", data: { pergunta: one(q.question, "pt")!, slug: q.id, ordem: (i + 1) * 10, temas: q.topics, confirmada: q.answer.confirmed } });
    await translate("perguntas", doc.id, { pergunta: q.question });
  }
  for (const [i, s] of church.journey.entries()) {
    const doc = await payload.create({ collection: "passos", overrideAccess: true, context: quiet, locale: "pt", data: { titulo: one(s.title, "pt")!, slug: s.id, ordem: (i + 1) * 10, falta: s.need, texto: s.text.value ? one(s.text.value, "pt") : undefined, confirmado: s.text.confirmed } });
    await translate("passos", doc.id, { titulo: s.title, texto: s.text.value });
  }
  const { address: a, contact: c, pastorPortrait: r, about } = church;
  const aboutIn = (l: "pt" | "en" | "es") => about.value?.paragraphs.map((p) => one(p, l) ?? "").join("\n");
  await payload.updateGlobal({ slug: "igreja", overrideAccess: true, context: quiet, locale: "pt", data: {
    endereco: { rua: a.value?.street, unidade: a.value?.unit, cidade: a.value?.city, confirmado: a.confirmed },
    telefone: { numero: c.value?.phone, confirmado: c.confirmed },
    festas: church.holidays.map((h) => ({ de: h.from, ate: h.until })),
    retrato: r.value ? { foto: await upload(r.value, true), foco: r.value.focus, confirmado: r.confirmed } : undefined,
    sobre: { texto: aboutIn("pt"), confirmado: about.confirmed },
  } });
  for (const locale of LANGS) await payload.updateGlobal({ slug: "igreja", overrideAccess: true, context: quiet, locale, data: { sobre: { texto: aboutIn(locale), confirmado: about.confirmed } } });
  await payload.updateGlobal({ slug: "formularios", overrideAccess: true, context: quiet, data: { dias: church.retentionDays } });
  for (const [i, g] of (church.giving.value?.funds ?? []).entries()) {
    const doc = await payload.create({ collection: "fundos", overrideAccess: true, context: quiet, locale: "pt", data: { nome: one(g.name, "pt")!, slug: g.id, tipo: g.kind, ordem: (i + 1) * 10, ativo: true } });
    for (const locale of LANGS) await payload.update({ collection: "fundos", id: doc.id, overrideAccess: true, context: quiet, locale, data: { nome: one(g.name, locale) } });
  }
  return "filled";
}
