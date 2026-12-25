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
const Ofertas: GlobalConfig = {
  slug: "ofertas", label: "Página de ofertas", access: { read: only("owner", "tesouraria"), update: only("owner", "tesouraria") }, hooks: { afterChange: [changed] },
  admin: { group: "Ofertas", hidden: ({ user }) => !((user as unknown as { roles?: string[] })?.roles ?? []).some((r) => r === "owner" || r === "tesouraria"), description: "A página só abre com tudo preenchido, a privacidade aprovada e a conta Stripe da igreja ligada no servidor." },
  fields: [
    { name: "aberta", type: "checkbox", label: "Abrir a página de ofertas", defaultValue: false },
    { name: "nomeLegal", type: "text", label: "Nome legal da igreja, como no registro (sai no recibo)" },
    { name: "ein", type: "text", label: "EIN (sai no recibo)", validate: (v: unknown) => !v || /^\d{2}-\d{7}$/.test(String(v)) || "Use o formato 12-3456789." },
    { name: "textoConferido", type: "checkbox", label: "O contador ou a tesouraria conferiu o texto do recibo", defaultValue: false },
    { name: "applePay", type: "checkbox", label: "A igreja está aprovada para receber doações com Apple Pay", defaultValue: false, admin: { description: "A Apple pede que igrejas nos EUA tenham o Selo de Transparência da Candid (gratuito) antes de receber doações com Apple Pay. Marque só depois disso e de ligar o Apple Pay na conta Stripe. A página passa a avisar que ele é aceito." } },
    { name: "taxaPercentual", type: "number", label: "Taxa do cartão no Stripe, em %", defaultValue: 2.9, min: 0, max: 10, admin: { description: "Usada só na opção de cobrir a taxa. Confira os números da conta da igreja. Zero nos dois esconde a opção." } },
    { name: "taxaFixa", type: "number", label: "Taxa fixa por pagamento, em centavos", defaultValue: 30, min: 0, max: 100 },
    fact("zelle", "Zelle", { name: "texto", type: "text", label: "Telefone ou e-mail do Zelle da igreja" }),
  ],
};
export const globals = [Igreja, AoVivo, Formularios, Ofertas];
