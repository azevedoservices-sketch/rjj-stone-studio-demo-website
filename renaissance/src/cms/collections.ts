import { randomBytes } from "node:crypto";
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionBeforeChangeHook, CollectionConfig, Field, PayloadRequest } from "payload";
import { APIError } from "payload";
import { allowed, anyone, editors, nobody, only, photos, type Role } from "./access";
import { isSealed, open, seal } from "./crypto";
import { giftMark } from "./gifts";
import { giftEndpoints } from "./ledger";
import { mfaEndpoints } from "./mfa";
import { clearCache } from "./cache";
import { isEmail, receiptNumber } from "@/lib/giving";

/* ---------- Shared pieces ---------- */
async function audit(req: PayloadRequest, acao: string, onde: string, registro: string) {
  if (req.context.quiet) return;
  await req.payload.create({ collection: "historico", data: { acao, onde, registro, quem: req.user?.email ?? "sistema" }, overrideAccess: true, req });
}
/** Who changed what and when. Never the content itself. */
const changed: CollectionAfterChangeHook = async ({ req, operation, collection, doc }) => { clearCache(); await audit(req, operation === "create" ? "criou" : "alterou", collection.slug, String(doc.id)); return doc; };
const removed: CollectionAfterDeleteHook = async ({ req, collection, id }) => { clearCache(); await audit(req, "apagou", collection.slug, String(id)); };
const track = { afterChange: [changed], afterDelete: [removed] };
const content = { read: anyone, create: editors, update: editors, delete: editors };
const hideUnless = (...roles: Role[]) => ({ user }: { user: unknown }) => !((user as { roles?: Role[] } | null)?.roles ?? []).some((r) => roles.includes(r));

const text = (name: string, label: string, extra: object = {}): Field => ({ name, type: "text", label, ...extra }) as Field;
const area = (name: string, label: string, extra: object = {}): Field => ({ name, type: "textarea", label, localized: true, ...extra }) as Field;
const slug: Field = { name: "slug", type: "text", label: "Endereço da página", required: true, unique: true, index: true, admin: { position: "sidebar", description: "Só letras minúsculas, números e hífen. Exemplo: movidos-por-fe" }, validate: (v: unknown) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(v ?? "")) || "Use só letras minúsculas, números e hífen." };
const order: Field = { name: "ordem", type: "number", label: "Ordem", defaultValue: 100, admin: { position: "sidebar" } };
/** Each approval is separate. A record is public only when all of them are true. */
const publish: Field = {
  name: "publicacao", type: "group", label: "Aprovação", admin: { position: "sidebar" },
  fields: [
    { name: "conferido", type: "checkbox", label: "A igreja conferiu as informações", defaultValue: false },
    { name: "aprovado", type: "checkbox", label: "Aprovado para o site", defaultValue: false },
    { name: "de", type: "date", label: "Publicar a partir de", admin: { date: { pickerAppearance: "dayAndTime" } } },
    { name: "ate", type: "date", label: "Tirar do site em", admin: { date: { pickerAppearance: "dayAndTime" } } },
  ],
};
const photo = (name = "foto", label = "Foto"): Field => ({ name, type: "upload", relationTo: "media", label });

/* ---------- Schedule ---------- */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const isDate = (v: unknown) => {
  const d = new Date(`${v}T00:00:00Z`);
  // 30 February would roll over to March, so the date must survive the round trip.
  return (DATE.test(String(v ?? "")) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v) || "Use uma data que existe, no formato 2026-12-27.";
};
const isTime = (v: unknown) => TIME.test(String(v ?? "")) || "Use o formato 18:00.";
const optional = (check: (v: unknown) => true | string) => (v: unknown) => !v || check(v);

const Cultos: CollectionConfig = {
  slug: "cultos", labels: { singular: "Culto semanal", plural: "Cultos semanais" }, access: content, hooks: track,
  admin: { useAsTitle: "nome", group: "Agenda", description: "Vale para todas as semanas. Para mudar um dia só, use Mudanças de data." },
  fields: [
    text("nome", "Nome", { required: true }), slug,
    { name: "dia", type: "select", label: "Dia da semana", required: true, options: ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((label, i) => ({ label, value: String(i) })) },
    text("hora", "Horário", { required: true, validate: isTime }),
    { name: "minutos", type: "number", label: "Duração em minutos (só se confirmada)", min: 15, max: 480 },
    text("de", "Existe a partir de", { validate: optional(isDate) }), text("ate", "Existe até", { validate: optional(isDate) }),
    { name: "confirmado", type: "checkbox", label: "Horário confirmado pela igreja", defaultValue: false },
  ],
};
const Mudancas: CollectionConfig = {
  slug: "mudancas", defaultSort: "-data", labels: { singular: "Mudança de data", plural: "Mudanças de data" }, access: content,
  admin: { useAsTitle: "data", group: "Agenda", defaultColumns: ["data", "culto", "tipo", "hora"], description: "Muda somente a data escolhida. Os outros domingos continuam iguais. Para desfazer, apague a mudança." },
  indexes: [{ fields: ["culto", "data"], unique: true }],
  hooks: track,
  fields: [
    { name: "culto", type: "relationship", relationTo: "cultos", label: "Culto", required: true },
    text("data", "Data", { required: true, validate: isDate }),
    { name: "tipo", type: "select", label: "O que muda", required: true, options: [{ label: "Nada, só confirmar", value: "confirmar" }, { label: "Cancelar", value: "cancelar" }, { label: "Outro horário", value: "horario" }, { label: "Outro local", value: "local" }] },
    text("hora", "Novo horário", { admin: { condition: (_: unknown, s: { tipo?: string }) => s?.tipo === "horario" }, validate: (v: unknown, { siblingData }: { siblingData: { tipo?: string } }) => siblingData.tipo !== "horario" || isTime(v) }),
    { type: "collapsible", label: "Novo local", admin: { condition: (_, s) => s?.tipo === "local", description: "Se o endereço ainda não foi definido, deixe em branco. O site avisa que o local mudou e não manda ninguém para o endereço de sempre." }, fields: [text("rua", "Rua e número"), text("unidade", "Sala ou suite"), text("cidade", "Cidade e estado")] },
  ],
};
const Eventos: CollectionConfig = {
  slug: "eventos", labels: { singular: "Evento ou aviso", plural: "Eventos e avisos" }, access: content, hooks: track,
  admin: { useAsTitle: "titulo", group: "Agenda", description: "Sai do site sozinho quando termina." },
  fields: [
    text("titulo", "Título", { required: true, localized: true }), slug,
    { name: "tipo", type: "select", label: "Tipo", required: true, defaultValue: "evento", options: [{ label: "Evento", value: "evento" }, { label: "Aviso", value: "aviso" }] },
    area("texto", "Texto", { required: true }),
    { name: "inicio", type: "date", label: "Começa", required: true, admin: { date: { pickerAppearance: "dayAndTime" } } },
    { name: "fim", type: "date", label: "Termina", required: true, admin: { date: { pickerAppearance: "dayAndTime" } }, validate: (v: unknown, { siblingData }: { siblingData: unknown }) => { const i = (siblingData as { inicio?: string }).inicio; return Boolean(v && i && new Date(v as string) > new Date(i)) || "O fim precisa ser depois do começo."; } },
    text("local", "Local"), photo(), publish,
  ],
};

/* ---------- Content ---------- */
export function videoIdFrom(value: string) {
  const v = value.trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  try {
    const u = new URL(v);
    const host = u.hostname.replace(/^(www|m)\./, "");
    const id = host === "youtu.be" ? u.pathname.slice(1) : ["youtube.com", "youtube-nocookie.com"].includes(host) ? u.searchParams.get("v") ?? u.pathname.match(/^\/(?:live|embed|shorts)\/([\w-]{11})/)?.[1] : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
export const video = (name = "video", required = true): Field => ({
  name, type: "text", label: "Link do vídeo no YouTube", required,
  validate: (v: unknown) => (!v && !required) || Boolean(videoIdFrom(String(v ?? ""))) || "Cole um link do YouTube.",
  hooks: { beforeChange: [({ value }) => (value ? videoIdFrom(String(value)) : value)] },
});
const Mensagens: CollectionConfig = {
  slug: "mensagens", defaultSort: "ordem", labels: { singular: "Mensagem", plural: "Mensagens" }, access: content, hooks: track,
  admin: { useAsTitle: "titulo", group: "Conteúdo", defaultColumns: ["titulo", "pregador", "serie", "ordem"], description: "A primeira na ordem aparece em destaque na página inicial." },
  fields: [
    text("titulo", "Título", { required: true }), slug, order, text("pregador", "Pregador", { required: true }), text("serie", "Série"),
    { name: "temas", type: "text", hasMany: true, label: "Temas" }, video(),
    text("duracao", "Duração", { validate: optional((v) => /^(\d+:)?\d{1,2}:\d{2}$/.test(String(v)) || "Use o formato 46:32.") }),
    { ...photo(), required: true } as Field, text("foco", "Foco da foto", { admin: { description: "Exemplo: 50% 20%" }, validate: optional((v) => /^\d{1,3}% \d{1,3}%$/.test(String(v)) || "Exemplo: 50% 20%") }),
    area("resumo", "Resumo"), { name: "transcricao", type: "textarea", label: "Transcrição (um parágrafo por linha)" },
    { name: "transcricaoRevisada", type: "checkbox", label: "Transcrição revisada por uma pessoa", defaultValue: false }, publish,
  ],
};
const Ministerios: CollectionConfig = {
  slug: "ministerios", defaultSort: "ordem", labels: { singular: "Ministério ou grupo", plural: "Ministérios e grupos" }, access: content, hooks: track, admin: { useAsTitle: "titulo", group: "Conteúdo" },
  fields: [text("titulo", "Nome", { required: true, localized: true }), order, { name: "tipo", type: "select", label: "Tipo", required: true, defaultValue: "ministerio", options: [{ label: "Ministério", value: "ministerio" }, { label: "Grupo", value: "grupo" }] }, area("texto", "Texto", { required: true }), photo(), publish],
};
const Perguntas: CollectionConfig = {
  slug: "perguntas", defaultSort: "ordem", labels: { singular: "Pergunta de visitante", plural: "Perguntas de visitantes" }, access: content, hooks: track, admin: { useAsTitle: "pergunta", group: "Primeira visita", description: "Só aparece no site quando a resposta é confirmada." },
  fields: [text("pergunta", "Pergunta", { required: true, localized: true }), slug, order, area("resposta", "Resposta"),
    { name: "temas", type: "select", hasMany: true, label: "Ajuda quem", options: [{ label: "Vem sozinho", value: "sozinho" }, { label: "Vem com a família", value: "familia" }, { label: "Vem com crianças", value: "criancas" }, { label: "Precisa de acessibilidade", value: "acessibilidade" }, { label: "Quer conhecer alguém", value: "conhecer" }] },
    { name: "confirmada", type: "checkbox", label: "Resposta confirmada pela igreja", defaultValue: false }],
};
const Passos: CollectionConfig = {
  slug: "passos", defaultSort: "ordem", labels: { singular: "Passo do primeiro domingo", plural: "Seu primeiro domingo" }, access: content, hooks: track, admin: { useAsTitle: "titulo", group: "Primeira visita" },
  fields: [text("titulo", "Título", { required: true, localized: true }), slug, order, text("falta", "O que falta"), area("texto", "Texto"), photo(), { name: "confirmado", type: "checkbox", label: "Texto confirmado pela igreja", defaultValue: false }],
};
const Momentos: CollectionConfig = {
  slug: "momentos", defaultSort: "ordem", labels: { singular: "Foto da comunidade", plural: "Fotos da comunidade" }, access: content, hooks: track, admin: { group: "Conteúdo" },
  fields: [{ ...photo(), required: true } as Field, text("foco", "Foco da foto"), { name: "inicio", type: "checkbox", label: "Mostrar na colagem da página inicial", defaultValue: false, admin: { description: "Ligado: a foto passa sobre o telão da página inicial (até 7). Desligado: fica na página Comunidade." } }, order, publish],
};
const Media: CollectionConfig = {
  slug: "media", labels: { singular: "Foto", plural: "Fotos" }, access: { ...content, read: photos }, hooks: track, admin: { group: "Conteúdo", defaultColumns: ["filename", "alt", "permissao"] },
  // Photos are rebuilt as WebP, which also drops location and camera data. SVG is refused: it can carry scripts.
  upload: { staticDir: process.env.MEDIA_DIR || "media", mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"], formatOptions: { format: "webp", options: { quality: 82 } }, resizeOptions: { width: 2400, withoutEnlargement: true }, imageSizes: [{ name: "small", width: 900, withoutEnlargement: true }] },
  fields: [
    text("alt", "Descrição da foto", { required: true, localized: true, admin: { description: "O que uma pessoa que não vê a foto precisa saber." } }),
    { name: "permissao", type: "select", label: "Permissão de uso", required: true, defaultValue: "pendente", options: [{ label: "Pendente", value: "pendente" }, { label: "Concedida", value: "concedida" }, { label: "Retirada", value: "retirada" }] },
    { name: "menores", type: "checkbox", label: "Aparecem crianças ou adolescentes identificáveis", defaultValue: false },
    { name: "autorizacaoResponsaveis", type: "checkbox", label: "Temos autorização por escrito dos responsáveis", defaultValue: false, admin: { condition: (_, s) => Boolean(s?.menores) } },
    text("notaPermissao", "Onde está guardada a autorização"),
  ],
};

/* ---------- People ---------- */
const Users: CollectionConfig = {
  slug: "users", labels: { singular: "Pessoa da equipe", plural: "Equipe" },
  auth: { tokenExpiration: 60 * 60 * 8, maxLoginAttempts: 6, lockTime: 15 * 60_000, cookies: { sameSite: "Strict", secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP } },
  endpoints: mfaEndpoints,
  admin: { useAsTitle: "email", group: "Equipe", defaultColumns: ["email", "roles", "mfaEnabled"], hidden: hideUnless("owner") },
  access: {
    admin: ({ req }) => Boolean(req.user),
    read: async ({ req }) => ((await allowed(req, "owner")) ? true : req.user ? { id: { equals: req.user.id } } : false),
    create: only("owner"), delete: only("owner"), unlock: only("owner"),
    update: async ({ req }) => ((await allowed(req, "owner")) ? true : req.user ? { id: { equals: req.user.id } } : false),
  },
  hooks: {
    ...track,
    // The very first account is made on the server (npm run seed), never by whoever finds the page first.
    beforeOperation: [({ operation, req }) => { if (operation === "create" && !req.user && req.payloadAPI !== "local") throw new APIError("Crie a primeira conta pelo servidor.", 403); }],
  },
  fields: [
    text("nome", "Nome"),
    { name: "roles", type: "select", hasMany: true, label: "Funções", required: true, defaultValue: ["viewer"], saveToJWT: true, access: { create: ({ req }) => allowed(req, "owner"), update: ({ req }) => allowed(req, "owner") },
      options: [{ label: "Responsável (tudo, menos pedidos de oração e ofertas)", value: "owner" }, { label: "Editor (conteúdo e agenda)", value: "editor" }, { label: "Pastoral (pedidos de oração e contatos)", value: "pastoral" }, { label: "Tesouraria (ofertas e recibos)", value: "tesouraria" }, { label: "Leitor (só vê o conteúdo)", value: "viewer" }] },
    { name: "mfaEnabled", type: "checkbox", label: "Verificação em duas etapas ligada", defaultValue: false, admin: { description: "Desmarque para a pessoa cadastrar um celular novo." }, access: { create: nobody, update: ({ req, id }) => (req.user?.id === id ? false : allowed(req, "owner")) } },
    { name: "mfaSecret", type: "text", hidden: true, access: { read: nobody, create: nobody, update: nobody } },
    { name: "mfaLast", type: "number", hidden: true, access: { read: nobody, create: nobody, update: nobody } },
    { name: "mfaSessions", type: "array", hidden: true, access: { read: nobody, create: nobody, update: nobody }, fields: [{ name: "sid", type: "text" }] },
  ],
};
const status = (options: [string, string][]): Field => ({ name: "situacao", type: "select", label: "Situação", defaultValue: options[0][0], options: options.map(([value, label]) => ({ value, label })) });
const locked = (f: Field): Field => ({ ...f, access: { update: nobody } }) as Field;
const Contatos: CollectionConfig = {
  slug: "contatos", labels: { singular: "Cartão de conexão", plural: "Cartões de conexão" }, defaultSort: "-createdAt",
  access: { read: only("owner", "pastoral"), create: nobody, update: only("owner", "pastoral"), delete: only("owner", "pastoral") },
  hooks: track, admin: { useAsTitle: "nome", group: "Pessoas", hidden: hideUnless("owner", "pastoral"), defaultColumns: ["nome", "situacao", "createdAt"] },
  fields: [
    locked(text("nome", "Nome")), locked({ name: "interesses", type: "text", hasMany: true, label: "O que trouxe a pessoa" }), locked(text("forma", "Forma de contato")), locked(text("contato", "Contato")),
    locked({ name: "mensagem", type: "textarea", label: "Mensagem" }), locked({ name: "sms", type: "checkbox", label: "Aceita SMS" }), locked({ name: "whatsapp", type: "checkbox", label: "Aceita WhatsApp" }), locked(text("idioma", "Idioma")),
    status([["novo", "Novo"], ["andamento", "Em andamento"], ["concluido", "Concluído"]]), { name: "notas", type: "textarea", label: "Notas da equipe" },
    { name: "chave", type: "text", unique: true, hidden: true, access: { read: nobody } },
  ],
};
const sealed = (name: string, label: string, type: "text" | "textarea", role: Role = "pastoral", extra: object = {}): Field => ({
  name, type, label, ...extra, access: { update: nobody },
  hooks: {
    beforeChange: [({ value }) => (typeof value === "string" && value && !isSealed(value) ? seal(value) : value)],
    // Opened only for the one role that may read it, signed in with two steps. Everything else in the system sees sealed text.
    afterRead: [async ({ value, req }) => (typeof value === "string" && value.startsWith("v1.") && (await allowed(req, role)) ? open(value) : value)],
  },
}) as Field;
const Oracoes: CollectionConfig = {
  slug: "oracoes", labels: { singular: "Pedido de oração", plural: "Pedidos de oração" }, defaultSort: "-createdAt", versions: false, disableDuplicate: true,
  access: { read: only("pastoral"), create: nobody, update: only("pastoral"), delete: only("pastoral") },
  hooks: track,
  admin: { useAsTitle: "createdAt", group: "Pessoas", hidden: hideUnless("pastoral"), defaultColumns: ["createdAt", "situacao", "resposta", "apagarEm"], description: "Confidencial. Apagado automaticamente na data indicada." },
  fields: [
    sealed("pedido", "Pedido", "textarea"), { name: "resposta", type: "checkbox", label: "Quer que alguém entre em contato", access: { update: nobody } }, sealed("nome", "Nome", "text"), sealed("contato", "Contato", "text"), locked(text("idioma", "Idioma")),
    status([["novo", "Novo"], ["lido", "Lido"], ["orado", "Oramos"]]), { name: "apagarEm", type: "date", label: "Será apagado em", index: true, access: { update: nobody } },
    { name: "chave", type: "text", unique: true, hidden: true, access: { read: nobody } },
  ],
};
/* ---------- Giving ---------- */
const treasury = { read: only("tesouraria"), create: only("tesouraria"), update: only("tesouraria"), delete: nobody };
const Fundos: CollectionConfig = {
  slug: "fundos", defaultSort: "ordem", labels: { singular: "Destino da oferta", plural: "Destinos das ofertas" }, hooks: track,
  access: { read: only("owner", "tesouraria"), create: only("owner", "tesouraria"), update: only("owner", "tesouraria"), delete: nobody },
  admin: { useAsTitle: "nome", group: "Ofertas", hidden: hideUnless("owner", "tesouraria"), defaultColumns: ["nome", "tipo", "ativo"], description: "O que aparece para escolher na página de ofertas. Para tirar do site, desligue. O histórico continua." },
  fields: [
    text("nome", "Nome", { required: true, localized: true, maxLength: 80 }), slug,
    { name: "tipo", type: "select", label: "Tipo", required: true, defaultValue: "oferta", options: [{ label: "Oferta ou dízimo (recibo de contribuição)", value: "oferta" }, { label: "Pagamento de algo, como retiro ou curso (não é doação)", value: "pagamento" }] },
    { name: "preco", type: "number", label: "Valor fixo em dólares (opcional)", min: 1, validate: (v: unknown) => v == null || (Number(v) >= 1 && twoDecimals(v)) || "Use um valor como 150 ou 150.50." },
    { name: "ativo", type: "checkbox", label: "Aparece no site", defaultValue: true }, order,
  ],
};
const twoDecimals = (v: unknown) => typeof v === "number" && Number.isFinite(v) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
/** Nothing here can be rewritten. A mistake typed by hand is cancelled, and stays on the record as cancelled. */
const guardGift: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  if (operation === "create") {
    const byHand = Boolean(req.user);
    if (byHand) {
      if (!["zelle", "cheque", "dinheiro", "outro"].includes(data.forma)) throw new APIError("Escolha Zelle, cheque, dinheiro ou outro. Os pagamentos com cartão entram sozinhos.", 400);
      const { nomeLegal, ein, textoConferido } = await req.payload.findGlobal({ slug: "ofertas", overrideAccess: true, req });
      if (!nomeLegal || !ein || !textoConferido) throw new APIError("Antes de emitir recibos, preencha o nome legal, o EIN e a conferência do texto em Página de ofertas.", 400);
      if (!data.fundo) throw new APIError("Escolha o destino da oferta.", 400);
      const fund = await req.payload.findByID({ collection: "fundos", id: typeof data.fundo === "object" ? data.fundo.id : data.fundo, depth: 0, locale: data.idioma ?? "pt", overrideAccess: true, req });
      Object.assign(data, { chave: `mao_${randomBytes(16).toString("hex")}`, intencao: null, cliente: null, assinatura: null, ritmo: "once", situacao: "paga", reembolsado: 0, tipo: fund.tipo, fundoNome: fund.nome });
    }
    const email = String(data.email ?? "").trim().toLowerCase();
    // Checked here, because the field itself is already sealed when fields are checked.
    if (byHand && email && !isEmail(email)) throw new APIError("Escreva um e-mail válido, ou deixe em branco.", 400);
    Object.assign(data, { email, marca: email ? giftMark(email) : null, recibo: randomBytes(32).toString("hex"), envio: email ? "fila" : "sem-email", tentativas: 0, proxima: new Date().toISOString() });
  } else if (req.user && data.situacao !== originalDoc.situacao) {
    if (!String(originalDoc.chave ?? (await req.payload.findByID({ collection: "contribuicoes", id: originalDoc.id, depth: 0, showHiddenFields: true, overrideAccess: true, req })).chave).startsWith("mao_")) throw new APIError("Este pagamento veio do Stripe. Devolva o dinheiro no Stripe, e o recibo se corrige sozinho.", 400);
    if (data.situacao !== "anulada" || originalDoc.situacao !== "paga") throw new APIError("Um registro feito à mão só pode ser anulado. Depois, registre de novo do jeito certo.", 400);
    if (originalDoc.envio !== "sem-email") Object.assign(data, { envio: "fila", tentativas: 0, proxima: new Date().toISOString() });
  }
  return data;
};
const secret = (name: string, extra: object = {}): Field => ({ name, type: "text", hidden: true, access: { read: nobody, create: nobody, update: nobody }, ...extra }) as Field;
const auto = (f: Field): Field => ({ ...f, access: { create: nobody, update: nobody }, admin: { readOnly: true, condition: (d: { id?: unknown }) => Boolean(d?.id) } }) as Field;
const Contribuicoes: CollectionConfig = {
  slug: "contribuicoes", labels: { singular: "Contribuição", plural: "Contribuições" }, defaultSort: "-pagoEm", disableDuplicate: true, access: treasury,
  hooks: { ...track, beforeChange: [guardGift] }, endpoints: giftEndpoints,
  admin: { group: "Ofertas", hidden: hideUnless("tesouraria"), defaultColumns: ["numero", "pagoEm", "nome", "valor", "fundoNome", "forma", "situacao"], description: "Os pagamentos do site entram sozinhos. Aqui você registra Zelle, cheque e dinheiro, e a pessoa recebe o mesmo recibo." },
  fields: [
    { name: "numero", type: "text", virtual: true, label: "Recibo", admin: { readOnly: true, condition: (d) => Boolean(d?.id) }, hooks: { afterRead: [({ data }) => (data?.id && data.pagoEm ? receiptNumber(data.id, data.pagoEm) : undefined)] } },
    { name: "abrirRecibo", type: "ui", admin: { condition: (d) => Boolean(d?.id), components: { Field: "/cms/admin/Receipt#OpenReceipt" } } },
    sealed("nome", "Nome para o recibo", "text", "tesouraria", { required: true, maxLength: 400 }),
    sealed("email", "E-mail (sem ele, o recibo não é enviado)", "text", "tesouraria"),
    locked({ name: "valor", type: "number", label: "Valor em dólares", required: true, min: 0.01, validate: (v: unknown) => (twoDecimals(v) && Number(v) > 0 && Number(v) < 1_000_000) || "Use um valor como 150 ou 150.50." } as Field),
    locked({ name: "fundo", type: "relationship", relationTo: "fundos", label: "Destino" }),
    locked({ name: "forma", type: "select", label: "Forma", required: true, defaultValue: "zelle", options: [["zelle", "Zelle"], ["cheque", "Cheque"], ["dinheiro", "Dinheiro"], ["cartao", "Cartão, pelo site"], ["banco", "Conta bancária, pelo site"], ["outro", "Outro"]].map(([value, label]) => ({ value, label })) }),
    locked({ name: "pagoEm", type: "date", label: "Data em que foi recebida", required: true, index: true, defaultValue: () => new Date().toISOString(), validate: (v: unknown) => (Boolean(v) && new Date(v as string).getTime() < Date.now() + 86_400_000) || "A data não pode ser no futuro." } as Field),
    locked({ name: "idioma", type: "select", label: "Idioma do recibo", defaultValue: "pt", options: [{ value: "pt", label: "Português" }, { value: "en", label: "Inglês" }, { value: "es", label: "Espanhol" }] }),
    { name: "situacao", type: "select", label: "Situação", defaultValue: "paga", access: { create: nobody }, options: [["paga", "Recebida"], ["parcial", "Devolvida em parte"], ["reembolsada", "Devolvida"], ["contestada", "Contestada no banco"], ["anulada", "Anulada (erro de registro)"]].map(([value, label]) => ({ value, label })) },
    { name: "notas", type: "textarea", label: "Notas da tesouraria (não saem no recibo)" },
    auto(text("fundoNome", "Nome no recibo")), auto(text("tipo", "Tipo")), auto(text("ritmo", "Frequência")), auto({ name: "reembolsado", type: "number", label: "Valor devolvido", defaultValue: 0 }),
    auto({ name: "envio", type: "select", label: "E-mail do recibo", index: true, options: [["fila", "Na fila"], ["enviado", "Enviado"], ["falhou", "Falhou"], ["sem-email", "Sem e-mail"]].map(([value, label]) => ({ value, label })) }), auto({ name: "tentativas", type: "number", label: "Tentativas" }),
    { name: "proxima", type: "date", hidden: true, access: { read: nobody, create: nobody, update: nobody } },
    secret("chave", { unique: true, index: true }), secret("intencao", { index: true }), secret("marca", { index: true }), secret("recibo", { unique: true, index: true }), secret("cliente"), secret("assinatura"),
  ],
};
const Avisos: CollectionConfig = {
  slug: "avisos-equipe", labels: { singular: "Aviso por e-mail", plural: "Avisos por e-mail" }, defaultSort: "-createdAt",
  access: { read: only("owner", "pastoral"), create: nobody, update: nobody, delete: nobody }, admin: { group: "Equipe", hidden: hideUnless("owner", "pastoral"), defaultColumns: ["tipo", "situacao", "tentativas", "createdAt"], description: "E-mails para a equipe. Nunca contêm o texto dos pedidos." },
  fields: [text("tipo", "Tipo"), text("situacao", "Situação"), { name: "tentativas", type: "number", label: "Tentativas", defaultValue: 0 }, text("erro", "Último erro"), { name: "proxima", type: "date", label: "Próxima tentativa", index: true }],
};
const Historico: CollectionConfig = {
  slug: "historico", labels: { singular: "Registro", plural: "Histórico" }, defaultSort: "-createdAt", access: { read: only("owner"), create: nobody, update: nobody, delete: nobody },
  admin: { group: "Equipe", hidden: hideUnless("owner"), defaultColumns: ["createdAt", "quem", "acao", "onde", "registro"] }, fields: [text("quem", "Quem"), text("acao", "Ação"), text("onde", "Onde"), text("registro", "Registro")],
};
const Limites: CollectionConfig = {
  slug: "limites", access: { read: nobody, create: nobody, update: nobody, delete: nobody }, admin: { hidden: true },
  fields: [{ name: "chave", type: "text", unique: true, required: true }, { name: "total", type: "number" }, { name: "ate", type: "date", index: true }],
};
export const collections = [Cultos, Mudancas, Eventos, Mensagens, Momentos, Media, Ministerios, Perguntas, Passos, Contatos, Oracoes, Contribuicoes, Fundos, Users, Avisos, Historico, Limites];
