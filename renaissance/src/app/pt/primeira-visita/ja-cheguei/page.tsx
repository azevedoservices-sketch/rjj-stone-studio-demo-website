import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Entrance } from "@/components/Entrance";
import { Flag } from "@/components/Flag";
import { Shell } from "@/components/Shell";
import { VISIT } from "@/lib/links";
import { getSite } from "@/lib/site";

export const metadata: Metadata = { title: "Já cheguei", robots: { index: false } };

export default async function Arrival() {
  const { site } = await getSite();
  if (!site.hasArrival) notFound();
  const { photo, entrance, parking, accessible } = site.arrival;
  const steps = [
    { title: "A porta certa", fact: entrance },
    { title: "Onde estacionar", fact: parking },
    { title: "Entrada acessível", fact: accessible },
  ].filter((s) => s.fact.value || s.fact.unconfirmed);
  const contact = site.contact;
  return (
    <Shell site={site} here="arrival">
      <div className="wrap arrival">
        <h1>Que bom que você chegou.</h1>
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
