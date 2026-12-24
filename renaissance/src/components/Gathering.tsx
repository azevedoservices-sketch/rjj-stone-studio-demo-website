import type { Site } from "@/lib/facts";
import { formatDate, formatTime, formatVenue, formatWhen, relativeDay } from "@/lib/format";
import { calendarPath, directionLinks, invitePath, whatsappShare } from "@/lib/links";
import type { Gathering } from "@/lib/schedule";
import { CopyButton } from "./CopyButton";
import { Flag } from "./Flag";

export function CancelledNotice({ gatherings }: { gatherings: Gathering[] }) {
  return gatherings.map((g) => (
    <p className="notice" key={g.id}>
      <strong>Cancelado:</strong> o culto de {formatWhen(g)}, não vai acontecer.
    </p>
  ));
}

/** When and where. Handles every combination of known and missing details. */
export function GatheringSummary({ site, gathering, also = [], now }: { site: Site; gathering: Gathering | null; also?: Gathering[]; now: Date }) {
  const venue = gathering ? gathering.venue : site.schedule.venue;
  const day = gathering && relativeDay(gathering.date, now);
  const contact = site.contact.value;

  let missing: string | null = null;
  if (!gathering && !venue) missing = contact ? "Pergunte o horário e o endereço antes de sair." : "Os horários estão no Instagram da igreja.";
  else if (!gathering) missing = "Confirme o horário antes de sair.";
  else if (!venue) missing = gathering.venueChanged ? "O local deste culto mudou. Confirme o endereço antes de sair." : "Confirme o local antes de sair.";

  return (
    <div className="when-where">
      {gathering ? (
        <p className="when">
          <span className="when-label">{gathering.phase === "started" ? "Começou hoje às" : "Próximo culto"}</span>
          <span className="when-time">{formatTime(gathering.time)}</span>
          <span className="when-day">
            {day ? `${day}, ` : ""}
            {formatDate(gathering.date)}
          </span>
          {also.map((g) => (
            <a className="link" key={g.id} href={invitePath(g.id)}>Também às {formatTime(g.time)}</a>
          ))}
          <Flag show={site.unconfirmed.services} />
        </p>
      ) : null}
      {venue ? (
        <p className="where">
          {gathering ? null : <span className="when-label">Endereço habitual</span>}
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
          <a className="button" href={contact?.href ?? site.instagram}>
            {contact ? contact.label : gathering || venue ? "Ver no Instagram da igreja" : "Ver horários no Instagram"}
          </a>
        </p>
      ) : null}
    </div>
  );
}

export function Directions({ gathering, site }: { gathering: Gathering | null; site: Site }) {
  const venue = gathering ? gathering.venue : site.schedule.venue;
  if (!venue) return null;
  return (
    <section className="wrap directions" id="como-chegar" aria-labelledby="t-chegar">
      <h2 id="t-chegar">Como chegar</h2>
      <div>
        <p className="directions-address">
          {formatVenue(venue)}
          <Flag show={site.unconfirmed.address} />
        </p>
        <ul className="rows">
          {directionLinks(venue).map((l) => (
            <li key={l.name}><a href={l.href}>Abrir no {l.name}</a></li>
          ))}
          {site.contact.value ? <li><a href={site.contact.value.href}>{site.contact.value.label}</a></li> : null}
          <li><CopyButton text={formatVenue(venue)} /></li>
        </ul>
      </div>
    </section>
  );
}

export function GatheringActions({ gathering, origin }: { gathering: Gathering; origin: string }) {
  return (
    <p className="actions">
      {gathering.venue ? <a className="button" href="#como-chegar">Como chegar</a> : null}
      <a className="link" href={calendarPath(gathering.id)}>Salvar no calendário</a>
      <a className="link" href={whatsappShare(gathering, origin)}>Convidar pelo WhatsApp</a>
    </p>
  );
}

/** Explains what became of the gathering someone was invited to. */
export function InviteNotice({ invited }: { invited: Gathering | null }) {
  if (!invited) return <p className="notice">Não encontramos o culto deste convite.</p>;
  if (invited.cancelled) return <CancelledNotice gatherings={[invited]} />;
  if (invited.phase === "past") return <p className="notice">O culto deste convite, de {formatWhen(invited)}, já aconteceu.</p>;
  return <p className="notice">Alguém convidou você para este culto.</p>;
}
