import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { pt, type Dictionary } from "@/i18n/pt";
import type { Fund } from "./giving";
import type { Lang } from "./routes";
import type { Exception, Schedule, Service, Venue } from "./schedule";

/**
 * Every statement about the church is a Fact. Only confirmed facts reach the
 * public site. resolveChurch() is the single gate, so an unconfirmed value is
 * never sent to a public browser, not even hidden in the page data.
 */
export type Fact<T> =
  | { confirmed: true; label?: string; value: T }
  | { confirmed: false; label: string; value?: T };

export const confirmed = <T,>(value: T): Fact<T> => ({ confirmed: true, value });
export const unconfirmed = <T,>(label: string, value?: T): Fact<T> => ({ confirmed: false, label, value });

/** Portuguese is always present. Other languages fall back to it. */
export type Text = string | { pt: string; en?: string; es?: string };
export const say = (text: Text, lang: Lang) => (typeof text === "string" ? text : text[lang] || text.pt);

export type Topic = "sozinho" | "familia" | "criancas" | "acessibilidade" | "conhecer";
export type Contact = { phone: string; href: string };
export type Photo = { src: string; alt: Text; width: number; height: number; /** CSS object-position */ focus?: string };
/** x and y are fractions of the photo, placed by staff over the correct door. */
export type EntrancePhoto = Photo & { door: { x: number; y: number } };

export type Message = {
  slug: string; title: string; speaker: string; series?: string; duration?: string;
  videoId: string; photo: Photo; topics?: string[]; summary?: Text; transcript?: string[];
};
export type EventItem = { slug: string; kind: "evento" | "aviso"; title: Text; text: Text; startsAt: string; endsAt: string; place?: string; photo?: Photo };
export type Ministry = { id: string; kind: "ministerio" | "grupo"; title: Text; text: Text; photo?: Photo };
export type Welcome = { paragraphs: Text[]; name: string; role?: Text; signature?: Photo; videoId?: string; transcript?: string[] };
/** Name and EIN go on every receipt, so the page stays closed without them. */
export type Giving = { legalName: string; ein?: string; funds: (Omit<Fund, "name"> & { name: Text })[]; feePercent: number; feeFixed: number; applePay: boolean };
export type JourneyStep = { id: string; title: Text; need: string; text: Fact<Text>; photo?: Fact<Photo> };

export type Church = {
  name: string;
  city: string;
  instagram: string;
  facebook: string;
  youtube: string;
  /** The first one is featured. Never described as the latest. */
  messages: Fact<Message>[];
  address: Fact<Venue>;
  services: Fact<Service[]>;
  exceptions: Exception[];
  /** Dates when the usual hours must not be presented as confirmed. */
  holidays: { from: string; until: string }[];
  contact: Fact<Contact>;
  pastorPortrait: Fact<Photo>;
  pastorWelcome: Fact<Welcome>;
  arrival: { photo: Fact<EntrancePhoto>; entrance: Fact<Text>; parking: Fact<Text>; accessible: Fact<Text> };
  journey: JourneyStep[];
  questions: { id: string; question: Text; topics: Topic[]; answer: Fact<Text> }[];
  community: Fact<Photo>[];
  /** The church's own posts, over the wall on the home page. */
  collage: Fact<Photo>[];
  ministries: Fact<Ministry>[];
  events: Fact<EventItem>[];
  about: Fact<{ paragraphs: Text[] }>;
  /** On only until its own end time. A schedule alone never shows a live badge. */
  live: { videoId: string; until: string } | null;
  /** A reviewed privacy text is required before either form can open to the public. */
  forms: { connect: Fact<true>; prayer: Fact<true> };
  giving: Fact<Giving>;
  zelle: Fact<string>;
  retentionDays: number;
  translations: { en: Fact<true>; es: Fact<true> };
};

export type Audience = "public" | "preview";
/** What a page receives: a value, or null with a flag saying it is still needed. */
export type Shown<T> = { value: T | null; unconfirmed: boolean };
type ShownPhoto = Omit<Photo, "alt"> & { alt: string };

const dictionaries: Record<Lang, Dictionary> = { pt, en, es };
/** What the server can really do right now. Forms never open without it. */
export type Capabilities = { connect: boolean; prayer: boolean; giving: boolean; email: boolean };
const NOTHING: Capabilities = { connect: false, prayer: false, giving: false, email: false };

export function resolveChurch(church: Church, audience: Audience, lang: Lang = "pt", now = new Date(), can = NOTHING) {
  const preview = audience === "preview";
  const pending: string[] = [];
  const show = <T,>(fact: Fact<T>): Shown<T> => {
    if (fact.confirmed) return { value: fact.value, unconfirmed: false };
    if (!preview) return { value: null, unconfirmed: false };
    pending.push(fact.label);
    return { value: fact.value ?? null, unconfirmed: true };
  };
  const map = <T, U>(s: Shown<T>, f: (v: T) => U): Shown<U> => ({ value: s.value === null ? null : f(s.value), unconfirmed: s.unconfirmed });
  const text = (f: Fact<Text>) => map(show(f), (v) => say(v, lang));
  const photo = <P extends Photo>(p: P): Omit<P, "alt"> & { alt: string } => ({ ...p, alt: say(p.alt, lang) });
  /** Lists drop what may not be shown instead of leaving a hole. */
  const list = <T, U>(facts: Fact<T>[], f: (v: T) => U) =>
    facts.map((x) => map(show(x), f)).flatMap((x) => (x.value === null ? [] : [{ ...x.value, unconfirmed: x.unconfirmed }]));

  const address = show(church.address);
  const services = show(church.services);
  const contact = show(church.contact);
  const messages = list(church.messages, (m) => ({ ...m, photo: photo(m.photo), summary: m.summary && say(m.summary, lang) }));
  const arrival = {
    photo: map(show(church.arrival.photo), photo),
    entrance: text(church.arrival.entrance),
    parking: text(church.arrival.parking),
    accessible: text(church.arrival.accessible),
  };
  const questions = church.questions
    .filter((q) => preview || q.answer.confirmed)
    .map(({ answer, question, ...q }) => {
      const a = text(answer);
      return { ...q, question: say(question, lang), answer: a.value, unconfirmed: a.unconfirmed };
    });
  const journey = church.journey
    .filter((s) => preview || s.text.confirmed)
    .map((s) => {
      const t = text(s.text);
      return { id: s.id, title: say(s.title, lang), need: s.need, text: t.value, unconfirmed: t.unconfirmed, photo: s.photo ? map(show(s.photo), photo) : null };
    });
  const schedule: Schedule = {
    services: services.value ?? [],
    exceptions: church.exceptions,
    holidays: church.holidays,
    venue: address.value,
  };
  const events = list(church.events, (e) => ({ ...e, title: say(e.title, lang), text: say(e.text, lang), photo: e.photo && photo(e.photo) }))
    .filter((e) => Date.parse(e.endsAt) > now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const form = (fact: Fact<true>, works: boolean) => {
    const f = show(fact);
    return { visible: preview || (fact.confirmed && works), works, unconfirmed: f.unconfirmed };
  };

  const giving = show(church.giving);
  const mayGive = preview || (church.giving.confirmed && can.giving);

  return {
    lang,
    t: dictionaries[lang],
    name: church.name,
    city: church.city,
    instagram: church.instagram,
    facebook: church.facebook,
    youtube: church.youtube,
    preview,
    schedule,
    contact,
    messages,
    message: messages[0] ?? null,
    portrait: map(show(church.pastorPortrait), photo) as Shown<ShownPhoto>,
    welcome: map(show(church.pastorWelcome), (w) => ({
      ...w, paragraphs: w.paragraphs.map((p) => say(p, lang)), role: w.role && say(w.role, lang), signature: w.signature && photo(w.signature),
    })),
    arrival,
    /** Já cheguei only exists when it can tell someone where to go. */
    hasArrival: preview || Boolean(address.value?.unit) || arrival.entrance.value !== null || arrival.photo.value !== null,
    /** Three real steps make a journey. Fewer would feel broken. */
    journey: journey.length >= 3 ? journey : [],
    questions,
    community: list(church.community, photo),
    collage: list(church.collage, photo),
    ministries: list(church.ministries, (m) => ({ ...m, title: say(m.title, lang), text: say(m.text, lang), photo: m.photo && photo(m.photo) })),
    events,
    about: map(show(church.about), (a) => a.paragraphs.map((p) => say(p, lang))),
    live: church.live && Date.parse(church.live.until) > now.getTime() ? church.live : null,
    forms: { connect: form(church.forms.connect, can.connect), prayer: form(church.forms.prayer, can.prayer) },
    giving: { visible: mayGive, works: can.giving && church.giving.confirmed, email: can.email, unconfirmed: giving.unconfirmed, ...(mayGive && giving.value ? { ...giving.value, funds: giving.value.funds.map((f) => ({ ...f, name: say(f.name, lang) })) } : { legalName: "", ein: undefined, funds: [] as Fund[], feePercent: 0, feeFixed: 0, applePay: false }) },
    zelle: mayGive ? show(church.zelle) : { value: null, unconfirmed: false },
    retentionDays: church.retentionDays,
    languages: (["pt", "en", "es"] as const).filter((l) => l === "pt" || preview || church.translations[l].confirmed),
    unconfirmed: { address: address.unconfirmed, services: services.unconfirmed },
    pending,
  };
}

export type Site = ReturnType<typeof resolveChurch>;
export type ShownQuestion = Site["questions"][number];
export type ShownMessage = Site["messages"][number];
