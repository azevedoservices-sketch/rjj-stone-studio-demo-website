import type { Field, GlobalAfterChangeHook, GlobalConfig } from "payload";
import { anyone, editors, only } from "./access";
import { clearCache } from "./cache";
import { video } from "./collections";

const changed: GlobalAfterChangeHook = async ({ req, global, doc }) => {
  clearCache();
  if (!req.context.quiet) await req.payload.create({ collection: "historico", data: { acao: "alterou", onde: global.slug, registro: "", quem: req.user?.email ?? "sistema" }, overrideAccess: true, req });
  return doc;
};
const ok = (label = "Confirmado pela igreja"): Field => ({ name: "confirmado", type: "checkbox", label, defaultValue: false });
const fact = (name: string, label: string, ...fields: Field[]): Field => ({ name, type: "group", label, fields: [...fields, ok()] });
const words = (name: string, label: string): Field => ({ name, type: "textarea", label, localized: true });
const photo = (name: string, label: string): Field => ({ name, type: "upload", relationTo: "media", label });

const Igreja: GlobalConfig = {
  slug: "igreja", label: "Informações da igreja", access: { read: anyone, update: editors }, hooks: { afterChange: [changed] }, admin: { group: "Conteúdo", description: "O que não estiver confirmado não aparece no site." },
  fields: [{ type: "tabs", tabs: [
    { label: "Endereço e contato", fields: [
      fact("endereco", "Endereço", { name: "rua", type: "text", label: "Rua e número" }, { name: "unidade", type: "text", label: "Sala ou suite" }, { name: "cidade", type: "text", label: "Cidade e estado" }),
      fact("telefone", "Telefone que alguém atende", { name: "numero", type: "text", label: "Número", validate: (v: unknown) => !v || String(v).replace(/\D/g, "").length >= 10 || "Escreva o número com o código de área." }),
      { name: "festas", type: "array", label: "Semanas de festas", labels: { singular: "Período", plural: "Períodos" }, admin: { description: "Nessas datas o site pede para confirmar antes de vir. Para confirmar um culto, crie uma Mudança de data do tipo Nada, só confirmar." }, fields: [{ name: "de", type: "text", label: "De (2026-12-24)", required: true }, { name: "ate", type: "text", label: "Até (2027-01-03)", required: true }] },
    ] },
    { label: "Chegada", fields: [
      fact("fotoEntrada", "Foto da entrada", photo("foto", "Foto tirada do estacionamento"), { name: "portaX", type: "number", label: "Porta: distância da esquerda, de 0 a 100", min: 0, max: 100 }, { name: "portaY", type: "number", label: "Porta: distância do topo, de 0 a 100", min: 0, max: 100 }),
      fact("porta", "A porta certa", words("texto", "Como reconhecer")), fact("estacionamento", "Onde estacionar", words("texto", "Instruções")), fact("acessivel", "Entrada acessível", words("texto", "Instruções")),
    ] },
    { label: "Pastor", fields: [
      fact("retrato", "Retrato", photo("foto", "Foto"), { name: "foco", type: "text", label: "Foco (50% 20%)" }),
      fact("mensagemPastor", "Mensagem do pastor, com as palavras dele", words("texto", "Texto (um parágrafo por linha)"), { name: "nome", type: "text", label: "Nome" }, { name: "funcao", type: "text", label: "Função", localized: true }, photo("assinatura", "Assinatura feita por ele"), video("video", false), { name: "transcricao", type: "textarea", label: "Transcrição do vídeo" }),
    ] },
    { label: "Sobre", fields: [fact("sobre", "Sobre a igreja", words("texto", "Texto (um parágrafo por linha)"))] },
    { label: "Idiomas", fields: [{ name: "ingles", type: "checkbox", label: "O inglês foi lido e aprovado", defaultValue: false }, { name: "espanhol", type: "checkbox", label: "O espanhol foi lido e aprovado", defaultValue: false }] },
  ] }],
};
const AoVivo: GlobalConfig = {
  slug: "ao-vivo", label: "Transmissão ao vivo", access: { read: anyone, update: editors }, hooks: { afterChange: [changed] }, admin: { group: "Agenda", description: "O aviso de ao vivo desliga sozinho no horário final." },
  fields: [{ name: "ligado", type: "checkbox", label: "Estamos ao vivo agora", defaultValue: false }, video("video", false),
    { name: "ate", type: "date", label: "Desligar em", admin: { date: { pickerAppearance: "dayAndTime" } }, validate: (v: unknown, { siblingData }: { siblingData: unknown }) => { const s = siblingData as { ligado?: boolean }; if (!s.ligado) return true; const left = v ? new Date(v as string).getTime() - Date.now() : 0; return (left > 0 && left < 12 * 3600_000) || "Escolha um horário nas próximas 12 horas."; } }],
};
const Formularios: GlobalConfig = {
  slug: "formularios", label: "Formulários", access: { read: only("owner"), update: only("owner") }, hooks: { afterChange: [changed] }, admin: { group: "Pessoas", hidden: ({ user }) => !((user as unknown as { roles?: string[] })?.roles ?? []).includes("owner") },
  fields: [
    { name: "privacidadeAprovada", type: "checkbox", label: "A igreja leu e aprovou a página de privacidade", defaultValue: false },
    { name: "conexao", type: "checkbox", label: "Abrir o cartão de conexão", defaultValue: false },
    { name: "oracao", type: "checkbox", label: "Abrir os pedidos de oração", defaultValue: false },
    { name: "dias", type: "number", label: "Apagar pedidos de oração depois de quantos dias", defaultValue: 90, min: 7, max: 365, required: true },
    { name: "emails", type: "text", hasMany: true, label: "E-mails que recebem o aviso (sem o conteúdo)" },
  ],
};
export const globals = [Igreja, AoVivo, Formularios];
