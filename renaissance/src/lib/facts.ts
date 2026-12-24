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

export type Topic = "sozinho" | "familia" | "criancas" | "acessibilidade" | "conhecer";
/** label is the whole action, for example "Ligar para 555-0100". */
export type Contact = { label: string; href: string };
export type Photo = { src: string; alt: string; width: number; height: number };
/** x and y are fractions of the photo, placed by staff over the correct door. */
export type EntrancePhoto = Photo & { door: { x: number; y: number } };

export type Church = {
  name: string;
  city: string;
  instagram: string;
  facebook: string;
  youtube: string;
  /** One message from the archive. Never described as the latest. */
  message: Fact<{ title: string; speaker: string; href: string; photo: Photo }>;
  address: Fact<Venue>;
  services: Fact<Service[]>;
  exceptions: Exception[];
  contact: Fact<Contact>;
  pastorWelcome: Fact<{ paragraphs: string[]; name: string }>;
  arrival: {
    photo: Fact<EntrancePhoto>;
    entrance: Fact<string>;
    parking: Fact<string>;
    accessible: Fact<string>;
  };
  questions: { id: string; question: string; topics: Topic[]; answer: Fact<string> }[];
};

export type Audience = "public" | "preview";
/** What a page receives: a value, or null with a flag saying it is still needed. */
export type Shown<T> = { value: T | null; unconfirmed: boolean };

export function resolveChurch(church: Church, audience: Audience) {
  const preview = audience === "preview";
  const pending: string[] = [];
  const show = <T,>(fact: Fact<T>): Shown<T> => {
    if (fact.confirmed) return { value: fact.value, unconfirmed: false };
    if (!preview) return { value: null, unconfirmed: false };
    pending.push(fact.label);
    return { value: fact.value ?? null, unconfirmed: true };
  };

  const address = show(church.address);
  const services = show(church.services);
  const contact = show(church.contact);
  const message = show(church.message);
  const pastorWelcome = show(church.pastorWelcome);
  const arrival = {
    photo: show(church.arrival.photo),
    entrance: show(church.arrival.entrance),
    parking: show(church.arrival.parking),
    accessible: show(church.arrival.accessible),
  };
  const questions = church.questions
    .filter((q) => preview || q.answer.confirmed)
    .map(({ answer, ...q }) => {
      const a = show(answer);
      return { ...q, answer: a.value, unconfirmed: a.unconfirmed };
    });
  const schedule: Schedule = {
    services: services.value ?? [],
    exceptions: church.exceptions,
    venue: address.value,
  };

  return {
    name: church.name,
    city: church.city,
    instagram: church.instagram,
    facebook: church.facebook,
    youtube: church.youtube,
    preview,
    schedule,
    contact,
    message,
    pastorWelcome,
    arrival,
    /** Já cheguei only exists when it can tell someone where to go. */
    hasArrival: preview || Boolean(address.value?.unit) || arrival.entrance.value !== null || arrival.photo.value !== null,
    questions,
    unconfirmed: { address: address.unconfirmed, services: services.unconfirmed },
    pending,
  };
}

export type Site = ReturnType<typeof resolveChurch>;
export type ShownQuestion = Site["questions"][number];
