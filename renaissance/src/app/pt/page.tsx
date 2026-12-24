import type { Metadata } from "next";
import { CancelledNotice, GatheringSummary } from "@/components/Gathering";
import { Flag } from "@/components/Flag";
import { Opening } from "@/components/Opening";
import { Footer, PreviewBar } from "@/components/Shell";
import { StructuredData } from "@/components/StructuredData";
import { VISIT } from "@/lib/links";
import { nextGathering } from "@/lib/schedule";
import { getSite } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/pt" } };

export default async function Home() {
  const { site, now } = await getSite();
  const { gathering, alsoThatDay, cancelled } = nextGathering(site.schedule, now);
  const hasPlace = Boolean(gathering ? gathering.venue : site.schedule.venue);
  const message = site.message.value;
  const welcome = site.pastorWelcome;
  return (
    <>
      <PreviewBar site={site} />
      <main>
        <Opening site={site} gathering={gathering} now={now} />

        <section className="first" aria-labelledby="t-primeira">
          <div className="wrap first-grid">
            <div className="first-text">
              <h2 id="t-primeira">Sua primeira vez aqui?</h2>
              <p className="lead">Não é preciso se cadastrar para visitar. Veja quando e onde a igreja se reúne.</p>
              <p className="actions">
                <a className="button" href={VISIT}>Planeje sua visita</a>
                {hasPlace ? <a className="link" href={`${VISIT}#como-chegar`}>Como chegar</a> : null}
              </p>
            </div>
            <div>
              <CancelledNotice gatherings={cancelled} />
              <GatheringSummary site={site} gathering={gathering} also={alsoThatDay} now={now} />
            </div>
          </div>
        </section>

        {welcome.value || welcome.unconfirmed ? (
          <section className="welcome" aria-labelledby="t-mensagem">
            <div className="wrap welcome-grid">
              <h2 id="t-mensagem">Uma mensagem para você.</h2>
              {welcome.value ? (
                <blockquote>
                  {welcome.value.paragraphs.map((p) => <p key={p}>{p}</p>)}
                  <footer>{welcome.value.name}</footer>
                </blockquote>
              ) : (
                <div className="welcome-need">
                  <Flag show need="Resposta do pastor, com as palavras dele, e um retrato" />
                  <p>“Pastor, o que o senhor diria para alguém que está entrando sozinho em uma igreja pela primeira vez depois de muitos anos?”</p>
                </div>
              )}
            </div>
          </section>
        ) : null}

        <section className="message" aria-labelledby="t-assistir">
          <div className="wrap message-body">
            <h2 id="t-assistir">Uma mensagem para o seu momento.</h2>
            {message ? <img src={message.photo.src} alt={message.photo.alt} width={message.photo.width} height={message.photo.height} loading="lazy" /> : null}
            <div className="message-text">
              {message ? (
                <>
                  <h3>{message.title}</h3>
                  <p>{message.speaker}</p>
                </>
              ) : null}
              <p className="actions">
                {message ? <a className="button" href={message.href}>Assistir no YouTube</a> : null}
                <a className="link" href={site.youtube}>Ver todas as mensagens</a>
              </p>
            </div>
          </div>
        </section>

        <section className="wrap steps" aria-labelledby="t-participar">
          <h2 id="t-participar">Como você quer participar?</h2>
          <ul className="rows rows-large">
            <li><a href={VISIT}>Quero visitar<small>Planeje sua primeira visita</small></a></li>
            <li><a href={site.youtube}>Quero assistir<small>Mensagens no YouTube</small></a></li>
            <li><a href={site.instagram}>Quero conhecer a igreja<small>O dia a dia no Instagram</small></a></li>
          </ul>
        </section>
      </main>
      <Footer site={site} />
      <StructuredData site={site} />
    </>
  );
}
