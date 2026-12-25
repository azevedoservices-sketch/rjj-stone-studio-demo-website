import type { BasePayload } from "payload";
import { church as file } from "@/content/church";
import type { Capabilities, Church, EventItem, Fact, Message, Ministry, Photo, Text, Topic } from "@/lib/facts";
import { photoApproved } from "./access";
import { readCache, writeCache } from "./cache";
import { hasKey } from "./crypto";
import { stripeReady } from "./stripe";

export const hasDatabase = () => Boolean(process.env.DATABASE_URI && process.env.PAYLOAD_SECRET);
export const capabilities = (): Capabilities => ({ connect: hasDatabase() && hasKey(), prayer: hasDatabase() && hasKey(), giving: hasDatabase() && hasKey() && stripeReady(), email: Boolean(process.env.SMTP_HOST) });

/** With a database, the church's own records. Without one, src/content/church.ts. */
export async function loadChurch(): Promise<Church> {
  if (!hasDatabase()) return file;
  const cached = readCache();
  if (cached) return cached;
  const [{ getPayload }, { default: config }] = await Promise.all([import("payload"), import("@payload-config")]);
  const value = await fromCms(await getPayload({ config }));
  writeCache(value);
  return value;
}

/* The CMS is read with every language at once, so localized fields arrive as { pt, en, es }. */
type Words = Partial<Record<"pt" | "en" | "es", string | null>> | null | undefined;
type Upload = { url?: string | null; width?: number | null; height?: number | null; alt?: Words; permissao?: string; menores?: boolean; autorizacaoResponsaveis?: boolean } | null | undefined;
type Approval = { conferido?: boolean; aprovado?: boolean; de?: string; ate?: string } | undefined;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

const words = (w: Words): Text | null => (w?.pt ? { pt: w.pt, en: w.en ?? undefined, es: w.es ?? undefined } : null);
const lines = (w: Words): Text[] => {
  const split = (s?: string | null) => (s ?? "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const [pt, en, es] = [split(w?.pt), split(w?.en), split(w?.es)];
  return pt.map((p, i) => ({ pt: p, en: en[i], es: es[i] }));
};
const paragraphs = (s?: string | null) => (s ? s.split(/\n+/).map((x) => x.trim()).filter(Boolean) : undefined);
/** A photo without permission gets the address that only the private preview can open. */
const picture = (m: Upload, focus?: string | null): Photo | null => (m?.url && m.width && m.height ? { src: photoApproved(m) ? m.url : `/reservado/${m.url.split("/").pop()}`, width: m.width, height: m.height, alt: words(m.alt) ?? "", focus: focus || undefined } : null);

export async function fromCms(payload: BasePayload, now = new Date()): Promise<Church> {
  const all = async (collection: "cultos" | "mudancas" | "eventos" | "mensagens" | "momentos" | "ministerios" | "perguntas" | "passos" | "fundos", sort = "ordem") =>
    (await payload.find({ collection, pagination: false, depth: 1, locale: "all", sort, overrideAccess: true })).docs as unknown as Doc[];
  const one = async (slug: "igreja" | "ao-vivo" | "formularios" | "ofertas") => (await payload.findGlobal({ slug, depth: 1, locale: "all", overrideAccess: true })) as unknown as Doc;
  const [cultos, mudancas, eventos, mensagens, momentos, ministerios, perguntas, passos, fundos, ig, live, forms, of] = await Promise.all([
    all("cultos", "hora"), all("mudancas", "data"), all("eventos", "inicio"), all("mensagens"), all("momentos"), all("ministerios"), all("perguntas"), all("passos"), all("fundos"), one("igreja"), one("ao-vivo"), one("formularios"), one("ofertas"),
  ]);

  const fact = <T,>(ok: unknown, value: T | null | undefined, label: string): Fact<T> => (ok && value != null ? { confirmed: true, value } : { confirmed: false, label, value: value ?? undefined });
  const live_ = (p: Approval) => Boolean(p?.conferido && p.aprovado && (!p.de || new Date(p.de) <= now) && (!p.ate || new Date(p.ate) > now));
  /** A photo without permission holds back whatever uses it. */
  const approved = (p: Approval, m?: Upload) => live_(p) && (!m || photoApproved(m));
  const phone = (n?: string) => (n ? { phone: n, href: `tel:+${n.replace(/\D/g, "").replace(/^(\d{10})$/, "1$1")}` } : null);
  const f = (name: string): Doc => ig[name] ?? {};

  const services = cultos.map((c) => ({ id: c.slug as string, weekday: Number(c.dia), start: c.hora as string, minutes: c.minutos ?? undefined, from: c.de || undefined, until: c.ate || undefined, ok: Boolean(c.confirmado) }));
  const ready = services.filter((s) => s.ok).map(({ id, weekday, start, minutes, from, until }) => ({ id, weekday, start, minutes, from, until }));
  const entrance = picture(f("fotoEntrada").foto);
  const door = f("fotoEntrada").portaX != null && f("fotoEntrada").portaY != null ? { x: f("fotoEntrada").portaX / 100, y: f("fotoEntrada").portaY / 100 } : null;
  const w = f("mensagemPastor");
  const funds = fundos.filter((x) => x.ativo).map((x) => ({ id: x.slug as string, name: words(x.nome) ?? "", kind: x.tipo as "oferta" | "pagamento", price: x.preco ? Math.round(x.preco * 100) : undefined }));
  const signature = w.assinatura && photoApproved(w.assinatura) ? picture(w.assinatura) : null;

  const moments = (home: boolean) => momentos.filter((m) => Boolean(m.inicio) === home).flatMap((m) => { const photo = picture(m.foto, m.foco); return photo ? [fact(approved(m.publicacao, m.foto), photo, "Permissão de quem aparece na foto")] : []; });
  return {
    ...file,
    address: fact(f("endereco").confirmado, f("endereco").rua ? { street: f("endereco").rua, unit: f("endereco").unidade || undefined, city: f("endereco").cidade || file.city } : null, "Endereço"),
    services: fact(ready.length > 0, ready, "Horários dos cultos"),
    exceptions: mudancas.filter((m) => m.culto?.slug).map((m) => ({
      serviceId: m.culto.slug, date: m.data, confirmed: true, cancelled: m.tipo === "cancelar" || undefined, start: m.tipo === "horario" ? m.hora : undefined,
      venue: m.tipo === "local" ? (m.rua ? { street: m.rua, unit: m.unidade || undefined, city: m.cidade || file.city } : null) : undefined,
    })),
    holidays: ((ig.festas ?? []) as Doc[]).map((h) => ({ from: h.de, until: h.ate })),
    contact: fact(f("telefone").confirmado, phone(f("telefone").numero), "Telefone que alguém atende"),
    messages: mensagens.flatMap((m): Fact<Message>[] => {
      const photo = picture(m.foto, m.foco);
      return photo ? [fact(approved(m.publicacao, m.foto), { slug: m.slug, title: m.titulo, speaker: m.pregador, series: m.serie || undefined, duration: m.duracao || undefined, videoId: m.video, photo, topics: m.temas?.length ? m.temas : undefined, summary: words(m.resumo) ?? undefined, transcript: m.transcricaoRevisada ? paragraphs(m.transcricao) : undefined }, `Mensagem: ${m.titulo}`)] : [];
    }),
    live: live.ligado && live.video && live.ate ? { videoId: live.video, until: live.ate } : null,
    pastorPortrait: fact(f("retrato").confirmado && photoApproved(f("retrato").foto ?? {}), picture(f("retrato").foto, f("retrato").foco), "Retrato do pastor"),
    pastorWelcome: fact(w.confirmado, w.texto?.pt && w.nome ? { paragraphs: lines(w.texto), name: w.nome, role: words(w.funcao) ?? undefined, signature: signature ?? undefined, videoId: w.video || undefined, transcript: paragraphs(w.transcricao) } : null, "Mensagem do pastor, com as palavras dele"),
    arrival: {
      photo: fact(f("fotoEntrada").confirmado && photoApproved(f("fotoEntrada").foto ?? {}), entrance && door ? { ...entrance, door } : null, "Foto da entrada com a porta marcada"),
      entrance: fact(f("porta").confirmado, words(f("porta").texto), "Porta correta"), parking: fact(f("estacionamento").confirmado, words(f("estacionamento").texto), "Onde estacionar"), accessible: fact(f("acessivel").confirmado, words(f("acessivel").texto), "Entrada acessível"),
    },
    journey: passos.map((p) => { const photo = picture(p.foto); return { id: p.slug, title: words(p.titulo) ?? "", need: p.falta || "Texto e foto", text: fact(p.confirmado, words(p.texto), `Primeiro domingo: ${p.titulo?.pt}`), photo: photo ? fact(photoApproved(p.foto), photo, `Permissão da foto: ${p.titulo?.pt}`) : undefined }; }),
    questions: perguntas.map((q) => ({ id: q.slug, question: words(q.pergunta) ?? "", topics: (q.temas ?? []) as Topic[], answer: fact(q.confirmada, words(q.resposta), `Resposta: ${q.pergunta?.pt}`) })),
    community: moments(false),
    collage: moments(true),
    ministries: ministerios.map((m) => fact(approved(m.publicacao, m.foto), { id: String(m.id), kind: m.tipo, title: words(m.titulo) ?? "", text: words(m.texto) ?? "", photo: picture(m.foto) ?? undefined } as Ministry, `Ministério: ${m.titulo?.pt}`)),
    events: eventos.map((e) => fact(approved(e.publicacao, e.foto), { slug: e.slug, kind: e.tipo, title: words(e.titulo) ?? "", text: words(e.texto) ?? "", startsAt: e.inicio, endsAt: e.fim, place: e.local || undefined, photo: picture(e.foto) ?? undefined } as EventItem, `Evento: ${e.titulo?.pt}`)),
    about: fact(f("sobre").confirmado, f("sobre").texto?.pt ? { paragraphs: lines(f("sobre").texto) } : null, "Texto sobre a igreja"),
    forms: { connect: fact(forms.privacidadeAprovada && forms.conexao, true as const, "Cartão de conexão: aprovar a privacidade"), prayer: fact(forms.privacidadeAprovada && forms.oracao, true as const, "Pedidos de oração: aprovar a privacidade") },
    giving: fact(forms.privacidadeAprovada && of.aberta && of.nomeLegal && of.ein && of.textoConferido && funds.length > 0, { legalName: of.nomeLegal ?? "", ein: of.ein || undefined, funds, feePercent: of.taxaPercentual ?? 0, feeFixed: of.taxaFixa ?? 0, applePay: Boolean(of.applePay) }, "Ofertas: conta Stripe da igreja, nome legal, EIN e texto do recibo conferido"),
    zelle: fact(of.zelle?.confirmado, of.zelle?.texto || null, "Zelle da igreja, se ela usa"),
    retentionDays: forms.dias ?? 90,
    translations: { en: fact(ig.ingles, true as const, "Inglês lido por alguém da igreja"), es: fact(ig.espanhol, true as const, "Espanhol lido por alguém da igreja") },
  };
}
