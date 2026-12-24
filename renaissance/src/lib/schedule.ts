/**
 * The one source of truth for gatherings. Pages, invitations, calendar files,
 * directions and structured data all read the Gathering objects made here.
 */
export const TIME_ZONE = "America/New_York";

/** Used only to decide when a gathering is over. Never shown to visitors. */
const ASSUMED_MINUTES = 120;
const LOOKAHEAD_DAYS = 60;
const DAY_MS = 86_400_000;

export type Venue = { street: string; unit?: string; city: string };

export type Service = {
  id: string;
  /** 0 = Sunday */
  weekday: number;
  /** Local time, HH:MM */
  start: string;
  minutes?: number;
  /** First and last local dates on which this service exists (inclusive). */
  from?: string;
  until?: string;
};

export type Exception = {
  serviceId: string;
  date: string;
  cancelled?: boolean;
  start?: string;
  /** null: the place changed but the new address is not known yet. */
  venue?: Venue | null;
  /** The church confirmed this date, even if nothing changes. Clears a holiday warning. */
  confirmed?: boolean;
};

export type Schedule = { services: Service[]; exceptions: Exception[]; holidays?: { from: string; until: string }[]; venue: Venue | null };

export type Gathering = {
  id: string;
  date: string;
  time: string;
  startsAt: string;
  endsAt: string | null;
  phase: "upcoming" | "started" | "past";
  cancelled: boolean;
  venue: Venue | null;
  venueChanged: boolean;
  /** Usual hours, inside a holiday period, not confirmed for this date. */
  holiday: boolean;
};

const wallClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function localParts(instant: Date) {
  const p = Object.fromEntries(wallClock.formatToParts(instant).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export const localDate = (instant: Date) => localParts(instant).date;

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function zonedToUtc(date: string, time: string): Date {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let guess = wanted;
  // Two corrections settle every case, including days when the clocks change.
  for (let i = 0; i < 2; i++) {
    const seen = localParts(new Date(guess));
    guess += wanted - Date.parse(`${seen.date}T${seen.time}:00Z`);
  }
  return new Date(guess);
}

function build(schedule: Schedule, service: Service, date: string, now: Date): Gathering {
  const change = schedule.exceptions.find((e) => e.serviceId === service.id && e.date === date);
  const time = change?.start ?? service.start;
  const start = zonedToUtc(date, time);
  const end = new Date(start.getTime() + (service.minutes ?? ASSUMED_MINUTES) * 60_000);
  return {
    id: `${service.id}-${date}`,
    date,
    time,
    startsAt: start.toISOString(),
    endsAt: service.minutes ? end.toISOString() : null,
    phase: now < start ? "upcoming" : now < end ? "started" : "past",
    cancelled: change?.cancelled ?? false,
    venue: change?.venue === undefined ? schedule.venue : change.venue,
    venueChanged: change?.venue !== undefined,
    holiday: !change && (schedule.holidays ?? []).some((h) => date >= h.from && date <= h.until),
  };
}

const runsOn = (s: Service, date: string) =>
  s.weekday === weekdayOf(date) && (!s.from || date >= s.from) && (!s.until || date <= s.until);

export type Next = { gathering: Gathering | null; alsoThatDay: Gathering[]; cancelled: Gathering[] };

/** The next gathering really happening, others that day, and cancellations up to then. */
export function nextGathering(schedule: Schedule, now: Date): Next {
  const today = localDate(now);
  const cancelled: Gathering[] = [];
  // Start yesterday so a service running past midnight is still found.
  for (let i = -1; i < LOOKAHEAD_DAYS; i++) {
    const date = addDays(today, i);
    const day = schedule.services
      .filter((s) => runsOn(s, date))
      .map((s) => build(schedule, s, date, now))
      .filter((g) => g.phase !== "past")
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    cancelled.push(...day.filter((g) => g.cancelled));
    const [gathering, ...alsoThatDay] = day.filter((g) => !g.cancelled);
    if (gathering) return { gathering, alsoThatDay, cancelled };
  }
  return { gathering: null, alsoThatDay: [], cancelled };
}

/** Looks up a stable invitation id such as "domingo-manha-2026-12-27". */
export function findGathering(schedule: Schedule, id: string, now: Date): Gathering | null {
  const match = /^([a-z0-9-]+)-(\d{4}-\d{2}-\d{2})$/.exec(id);
  if (!match) return null;
  const [, serviceId, date] = match;
  if (Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return null;
  const service = schedule.services.find((s) => s.id === serviceId);
  return service && runsOn(service, date) ? build(schedule, service, date, now) : null;
}
