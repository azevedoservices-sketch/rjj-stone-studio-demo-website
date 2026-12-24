import type { Metadata } from "next";
import { CancelledNotice, Directions, GatheringActions, GatheringSummary, InviteNotice } from "@/components/Gathering";
import { Planner } from "@/components/Planner";
import { Shell } from "@/components/Shell";
import { formatVenue, formatWhen } from "@/lib/format";
import { ARRIVAL, VISIT } from "@/lib/links";
import { findGathering, nextGathering } from "@/lib/schedule";
import { getSite } from "@/lib/site";

type Props = { searchParams: Promise<{ convite?: string | string[] }> };

async function load({ searchParams }: Props) {
  const { convite } = await searchParams;
  const data = await getSite();
  const id = typeof convite === "string" ? convite : null;
  const next = nextGathering(data.site.schedule, data.now);
  const invited = id ? findGathering(data.site.schedule, id, data.now) : null;
  const live = invited && !invited.cancelled && invited.phase !== "past" ? invited : null;
  return { ...data, id, invited, live, gathering: live ?? next.gathering, also: live ? [] : next.alsoThatDay, cancelled: next.cancelled };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { invited, site } = await load(props);
  let description = "Tudo para a sua primeira visita à Renaissance Church, em Marlborough, MA. Sem cadastro.";
  if (invited?.cancelled) description = `Cancelado: culto de ${formatWhen(invited)}.`;
  else if (invited?.phase === "past") description = `Este culto já aconteceu, em ${formatWhen(invited)}. Veja o próximo.`;
  else if (invited) description = `Culto ${formatWhen(invited)}. ${invited.venue ? formatVenue(invited.venue) : site.city}`;
  return { title: "Primeira Visita", description, openGraph: { title: "Sua primeira visita à Renaissance Church", description, images: ["/og.png"] }, alternates: { canonical: VISIT } };
}

export default async function FirstVisit(props: Props) {
  const { site, now, origin, id, invited, live, gathering, also, cancelled } = await load(props);
  return (
    <Shell site={site} here="visit">
      <div className="wrap page-intro visit-intro">
        <div>
          <h1>Sua primeira visita</h1>
          <p className="lead">Você não precisa se cadastrar. É só vir.</p>
        </div>
        <div>
          {id ? <InviteNotice invited={invited} /> : null}
          {live ? null : <CancelledNotice gatherings={cancelled.filter((g) => g.id !== invited?.id)} />}
          <GatheringSummary site={site} gathering={gathering} also={also} now={now} />
          {gathering ? <GatheringActions gathering={gathering} origin={origin} /> : null}
        </div>
      </div>

      <Directions site={site} gathering={gathering} />

      {site.hasArrival ? (
        <section className="arrive">
          <a className="wrap arrive-link" href={ARRIVAL}>
            <span className="arrive-title">Já cheguei</span>
            <span className="arrive-text">Está do lado de fora? Veja a porta certa e onde estacionar.</span>
          </a>
        </section>
      ) : null}

      {site.questions.length > 0 ? <Planner questions={site.questions} contact={site.contact} /> : null}
    </Shell>
  );
}
