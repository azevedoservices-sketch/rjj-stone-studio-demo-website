import type { Site } from "./facts";
import { fill, formatTime } from "./format";
import { href, type RouteKey } from "./routes";

export type Found = { label: string; hint: string; to: string; words: string };

/** Lowercase, without accents, so "oracao" finds "Oração". */
export const plainText = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** What people type, in any of the three languages. These words only lead to a page; they are never shown. */
const WORDS: Partial<Record<RouteKey, string>> = {
  home: "inicio home",
  visit: "horario hora culto domingo endereco mapa como chegar estacionamento visita criancas roupa schedule time service address directions parking kids horario culto direccion llegar ninos",
  arrival: "entrada porta suite estacionei cheguei door entrance arrived puerta llegue",
  messages: "pregacao sermao video youtube assistir palavra sermon watch preaching predica ver",
  live: "ao vivo transmissao online live stream en vivo",
  community: "fotos pessoas igreja familia photos people fotos gente",
  events: "agenda evento calendario event calendar evento",
  connect: "conhecer participar grupo contato connect join group conectar",
  prayer: "oracao orar pedido prayer pray request oracion pedir",
  give: "dizimo oferta doar contribuir pagar pagamento zelle cartao recibo tithe offering donate give pay receipt diezmo ofrenda donar recibo",
  about: "historia pastor quem somos crencas about history beliefs historia creencias",
  contact: "telefone ligar whatsapp instagram facebook phone call telefono llamar",
  privacy: "dados privacidade data privacy datos",
};

/** Only what a visitor may already open, so search can never reveal something unconfirmed. */
export function findList(site: Site, pages: RouteKey[]): Found[] {
  const { t, lang, schedule } = site;
  const item = (label: string, hint: string, to: string, words = ""): Found => ({ label, hint, to, words: plainText(`${label} ${hint} ${words}`) });
  const times = schedule.services.map((s) => formatTime(s.start, lang)).join(" · ");
  const hints: Partial<Record<RouteKey, string>> = { visit: times, contact: site.contact.value?.phone };
  return [
    ...pages.map((k) => item(t.nav[k], hints[k] ?? "", href(lang, k), WORDS[k])),
    ...(schedule.venue ? [item(t.sunday.directions, schedule.venue.street, `${href(lang, "visit")}#como-chegar`, WORDS.visit)] : []),
    ...(pages.includes("give") ? [item(t.mine.title, "", href(lang, "mine"), "recibo extrato imposto receipt statement tax recibo impuesto")] : []),
    ...(site.contact.value ? [item(fill(t.call, site.contact.value), "", site.contact.value.href, WORDS.contact)] : []),
    ...site.messages.map((m) => item(m.title, m.speaker, href(lang, "messages", m.slug), `${m.series ?? ""} ${WORDS.messages}`)),
  ];
}

/** Every typed word must be found. The start of the name comes first, then the start of any word in it. */
export function find(items: Found[], typed: string): Found[] {
  const words = plainText(typed).split(/\s+/).filter(Boolean);
  if (!words.length) return items.slice(0, 7);
  const rank = (i: Found) => { const l = plainText(i.label); return l.startsWith(words[0]) ? 0 : l.includes(` ${words[0]}`) ? 1 : ` ${i.words}`.includes(` ${words[0]}`) ? 2 : 3; };
  return items.filter((i) => words.every((w) => i.words.includes(w))).sort((a, b) => rank(a) - rank(b)).slice(0, 8);
}
