import type { Site } from "@/lib/facts";
import { fill, formatDate, formatTime, formatVenue, formatWhen, relativeDay } from "@/lib/format";
import { calendarPath, directionLinks, invitePath, whatsappShare } from "@/lib/links";
import type { Gathering } from "@/lib/schedule";
import { CopyButton } from "./CopyButton";
import { Flag } from "./Flag";

export function CancelledNotice({ site, gatherings }: { site: Site; gatherings: Gathering[] }) {
  return gatherings.map((g) => <p className="notice" key={g.id}>{fill(site.t.visit.cancelled, { when: formatWhen(g, site.lang) })}</p>);
}

/** When and where. Handles every combination of known and missing details. */
export function GatheringSummary({ site, gathering, also = [], now }: { site: Site; gathering: Gathering | null; also?: Gathering[]; now: Date }) {
  const { t, lang } = site;
  const venue = gathering ? gathering.venue : site.schedule.venue;
  const day = gathering && relativeDay(gathering.date, now, lang);
  const contact = site.contact.value;

  let missing: string | null = null;
  if (!gathering && !venue) missing = contact ? t.visit.askBoth : t.visit.askBothNoContact;
  else if (!gathering) missing = t.visit.askTime;
  else if (!venue) missing = gathering.venueChanged ? t.visit.askMoved : t.visit.askPlace;
  else if (gathering.holiday) missing = t.holiday;

  return (
    <div className="when-where">
      {gathering ? (
        <p className="when">
          <span className="when-label">{gathering.phase === "started" ? t.started : gathering.holiday ? t.usual : t.next}</span>
          <span className="when-time">{formatTime(gathering.time, lang)}</span>
          <span className="when-day">{day ? `${day}, ` : ""}{formatDate(gathering.date, lang)}</span>
          {also.map((g) => (
            <a className="link" key={g.id} href={invitePath(g.id, lang)}>{fill(t.sunday.also, { time: formatTime(g.time, lang) })}</a>
          ))}
          <Flag show={site.unconfirmed.services} />
        </p>
      ) : null}
      {venue ? (
        <p className="where">
          {gathering ? null : <span className="when-label">{t.sunday.address}</span>}
          <span>{venue.street}</span>
          {venue.unit ? <span>{venue.unit}</span> : null}
          <span>{venue.city}</span>
          <Flag show={site.unconfirmed.address && !gathering?.venueChanged} />
        </p>
      ) : (
        <p className={gathering ? "where" : "place"}>{site.city}</p>
      )}
      {missing ? (
        <p className="ask">
          <span>{missing}</span>
          <a className={gathering?.venue ? "link" : "button"} href={contact?.href ?? site.instagram}>{contact ? fill(t.call, contact) : t.visit.instagram}</a>
        </p>
      ) : null}
    </div>
  );
}

export function Directions({ gathering, site }: { gathering: Gathering | null; site: Site }) {
  const venue = gathering ? gathering.venue : site.schedule.venue;
  if (!venue) return null;
  const { t } = site;
  return (
    <section className="wrap directions" id="como-chegar" aria-labelledby="t-chegar">
      <h2 id="t-chegar">{t.sunday.directions}</h2>
      <div>
        <p className="directions-address">{formatVenue(venue)}<Flag show={site.unconfirmed.address} /></p>
        <ul className="rows">
          {directionLinks(venue).map((l) => <li key={l.name}><a href={l.href}>{fill(t.visit.openIn, { app: l.name })}</a></li>)}
          {site.contact.value ? <li><a href={site.contact.value.href}>{fill(t.call, site.contact.value)}</a></li> : null}
          <li><CopyButton text={formatVenue(venue)} labels={{ copy: t.visit.copy, copied: t.visit.copied, failed: t.visit.copyFailed }} /></li>
        </ul>
      </div>
    </section>
  );
}

export function GatheringActions({ site, gathering, origin }: { site: Site; gathering: Gathering; origin: string }) {
  const { t, lang } = site;
  return (
    <p className="actions">
      {gathering.venue ? <a className="button" href="#como-chegar">{t.sunday.directions}</a> : null}
      <a className="link" href={calendarPath(gathering.id, lang)}>{t.visit.calendar}</a>
      <a className="link" href={whatsappShare(gathering, origin, lang)}>{t.visit.share}</a>
    </p>
  );
}

/** Explains what became of the gathering someone was invited to. */
export function InviteNotice({ site, invited }: { site: Site; invited: Gathering | null }) {
  const { t, lang } = site;
  if (!invited) return <p className="notice">{t.visit.inviteUnknown}</p>;
  if (invited.cancelled) return <CancelledNotice site={site} gatherings={[invited]} />;
  if (invited.phase === "past") return <p className="notice">{fill(t.visit.invitePast, { when: formatWhen(invited, lang) })}</p>;
  return <p className="notice">{t.visit.invited}</p>;
}
