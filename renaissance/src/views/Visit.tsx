import { notFound } from "next/navigation";
import { Entrance } from "@/components/Entrance";
import { Flag } from "@/components/Flag";
import { CancelledNotice, Directions, GatheringActions, GatheringSummary, InviteNotice } from "@/components/Gathering";
import { Journey } from "@/components/Journey";
import { Planner } from "@/components/Planner";
import { Shell } from "@/components/Shell";
import type { Site } from "@/lib/facts";
import { fill } from "@/lib/format";
import { directionLinks } from "@/lib/links";
import { href } from "@/lib/routes";
import { findGathering, nextGathering } from "@/lib/schedule";

export function resolveInvite(site: Site, now: Date, id: string | null) {
  const next = nextGathering(site.schedule, now);
  const invited = id ? findGathering(site.schedule, id, now) : null;
  const live = invited && !invited.cancelled && invited.phase !== "past" ? invited : null;
  return { id, invited, live, gathering: live ?? next.gathering, also: live ? [] : next.alsoThatDay, cancelled: next.cancelled };
}

export function Visit({ site, now, origin, invite }: { site: Site; now: Date; origin: string; invite: string | null }) {
  const { t, lang } = site;
  const { id, invited, live, gathering, also, cancelled } = resolveInvite(site, now, invite);
  return (
    <Shell site={site} here={{ key: "visit" }}>
      <div className="wrap page-intro visit-intro">
        <div>
          <h1>{t.visit.title}</h1>
          <p className="lead">{t.visit.lead}</p>
        </div>
        <div>
          {id ? <InviteNotice site={site} invited={invited} /> : null}
          {live ? null : <CancelledNotice site={site} gatherings={cancelled.filter((g) => g.id !== invited?.id)} />}
          <GatheringSummary site={site} gathering={gathering} also={also} now={now} />
          {gathering ? <GatheringActions site={site} gathering={gathering} origin={origin} /> : null}
        </div>
      </div>

      <Directions site={site} gathering={gathering} />

      {site.hasArrival ? (
        <section className="arrive">
          <a className="wrap arrive-link" href={href(lang, "arrival")}>
            <span className="arrive-title">{t.nav.arrival}</span>
            <span className="arrive-text">{t.visit.outside}</span>
          </a>
        </section>
      ) : null}

      {site.journey.length > 0 ? (
        <section className="journey" id="primeiro-domingo" aria-labelledby="t-jornada">
          <div className="wrap journey-head"><h2 id="t-jornada">{t.journey.title}</h2><p>{t.journey.lead}</p></div>
          <Journey steps={site.journey} preview={site.preview} labels={t.journey} />
        </section>
      ) : null}

      {site.questions.length > 0 ? <Planner questions={site.questions} contact={site.contact} t={t.planner} call={t.call} /> : null}
    </Shell>
  );
}

export function Arrival({ site, now }: { site: Site; now: Date }) {
  if (!site.hasArrival) notFound();
  const { t, lang, contact } = site;
  const { photo, entrance, parking, accessible } = site.arrival;
  const steps = [
    { title: t.arrival.door, fact: entrance },
    { title: t.arrival.parking, fact: parking },
    { title: t.arrival.accessible, fact: accessible },
  ].filter((s) => s.fact.value || s.fact.unconfirmed);
  // Follow today's gathering, so a temporary address is never contradicted here.
  const { gathering } = nextGathering(site.schedule, now);
  const venue = gathering ? gathering.venue : site.schedule.venue;
  return (
    <Shell site={site} here={{ key: "arrival" }}>
      <div className="wrap arrival">
        <h1>{t.arrival.title}</h1>
        {venue ? (
          <div className="look-for">
            <p>{t.arrival.look}</p>
            <p className="look-for-unit">{venue.unit ?? venue.street}</p>
            <p>{venue.unit ? <>{venue.street}<br /></> : null}{venue.city}</p>
            <ul className="rows">{directionLinks(venue).map((l) => <li key={l.name}><a href={l.href}>{fill(t.visit.openIn, { app: l.name })}</a></li>)}</ul>
          </div>
        ) : null}
        <Entrance photo={photo} />
        <div className="arrival-steps">
          {steps.map((s) => <section key={s.title}><h2>{s.title}</h2>{s.fact.value ? <p>{s.fact.value}</p> : null}<Flag show={s.fact.unconfirmed} /></section>)}
          {contact.value || contact.unconfirmed ? (
            <section>
              <h2>{t.arrival.lost}</h2>
              {contact.value ? <p><a className="button" href={contact.value.href}>{fill(t.call, contact.value)}</a></p> : null}
              <Flag show={contact.unconfirmed} need="WhatsApp ou telefone que alguém acompanha" />
            </section>
          ) : null}
        </div>
        <p><a className="link" href={href(lang, "visit")}>{t.arrival.back}</a></p>
      </div>
    </Shell>
  );
}
