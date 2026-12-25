export const LANGS = ["pt", "en", "es"] as const;
export type Lang = (typeof LANGS)[number];
export const LOCALE: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es-US" };
export const isLang = (x: string): x is Lang => (LANGS as readonly string[]).includes(x);

/** One row per page. The same row gives the matching page in every language. */
export const ROUTES = {
  home: { pt: "", en: "", es: "" },
  visit: { pt: "primeira-visita", en: "visit", es: "visita" },
  arrival: { pt: "primeira-visita/ja-cheguei", en: "visit/i-am-here", es: "visita/ya-llegue" },
  messages: { pt: "mensagens", en: "messages", es: "mensajes" },
  live: { pt: "ao-vivo", en: "live", es: "en-vivo" },
  events: { pt: "eventos", en: "events", es: "eventos" },
  community: { pt: "comunidade", en: "community", es: "comunidad" },
  connect: { pt: "conectar", en: "connect", es: "conectar" },
  prayer: { pt: "oracao", en: "prayer", es: "oracion" },
  give: { pt: "ofertar", en: "give", es: "ofrendar" },
  receipt: { pt: "ofertar/recibo", en: "give/receipt", es: "ofrendar/recibo" },
  mine: { pt: "ofertar/meus-recibos", en: "give/my-receipts", es: "ofrendar/mis-recibos" },
  about: { pt: "sobre", en: "about", es: "nosotros" },
  contact: { pt: "contato", en: "contact", es: "contacto" },
  privacy: { pt: "privacidade", en: "privacy", es: "privacidad" },
} as const satisfies Record<string, Record<Lang, string>>;
export type RouteKey = keyof typeof ROUTES;

/** Pages that also have one page per item, such as /pt/mensagens/movidos-por-fe. */
const WITH_ITEMS: RouteKey[] = ["messages", "events"];

export const href = (lang: Lang, key: RouteKey, item?: string) =>
  ["", lang, ROUTES[key][lang], item].filter((p, i) => i === 0 || p).join("/");

export function match(lang: Lang, path: string[] = []): { key: RouteKey; item?: string } | null {
  const joined = path.join("/");
  for (const key of Object.keys(ROUTES) as RouteKey[]) if (ROUTES[key][lang] === joined) return { key };
  const item = path.at(-1);
  const parent = path.slice(0, -1).join("/");
  const key = WITH_ITEMS.find((k) => ROUTES[k][lang] === parent);
  return key && item ? { key, item } : null;
}
