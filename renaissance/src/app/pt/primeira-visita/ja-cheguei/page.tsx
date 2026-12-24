import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Entrance } from "@/components/Entrance";
import { Flag } from "@/components/Flag";
import { Shell } from "@/components/Shell";
import { directionLinks, VISIT } from "@/lib/links";
import { nextGathering } from "@/lib/schedule";
import { getSite } from "@/lib/site";

export const metadata: Metadata = { title: "Já cheguei", robots: { index: false } };

export default async function Arrival() {
  const { site, now } = await getSite();
  if (!site.hasArrival) notFound();
  const { photo, entrance, parking, accessible } = site.arrival;
  const steps = [
    { title: "A porta certa", fact: entrance },
    { title: "Onde estacionar", fact: parking },
    { title: "Entrada acessível", fact: accessible },
  ].filter((s) => s.fact.value || s.fact.unconfirmed);
  const contact = site.contact;
  // Follow today's gathering, so a temporary address is never contradicted here.
  const { gathering } = nextGathering(site.schedule, now);
  const venue = gathering ? gathering.venue : site.schedule.venue;
  return (
    <Shell site={site} here="arrival">
      <div className="wrap arrival">
        <h1>Que bom que você chegou.</h1>
        {venue ? (
          <div className="look-for">
            <p>Procure por</p>
            <p className="look-for-unit">{venue.unit ?? venue.street}</p>
            <p>{venue.unit ? <>{venue.street}<br /></> : null}{venue.city}</p>
            <ul className="rows">
              {directionLinks(venue).map((l) => <li key={l.name}><a href={l.href}>Abrir no {l.name}</a></li>)}
            </ul>
          </div>
        ) : null}
        <Entrance photo={photo} />
        <div className="arrival-steps">
          {steps.map((s) => (
            <section key={s.title}>
              <h2>{s.title}</h2>
              {s.fact.value ? <p>{s.fact.value}</p> : null}
              <Flag show={s.fact.unconfirmed} />
            </section>
          ))}
          {contact.value || contact.unconfirmed ? (
            <section>
              <h2>Não encontrou?</h2>
              {contact.value ? <p><a className="button" href={contact.value.href}>{contact.value.label}</a></p> : null}
              <Flag show={contact.unconfirmed} need="WhatsApp ou telefone que alguém acompanha" />
            </section>
          ) : null}
        </div>
        <p><a className="link" href={VISIT}>Voltar para Primeira Visita</a></p>
      </div>
    </Shell>
  );
}
