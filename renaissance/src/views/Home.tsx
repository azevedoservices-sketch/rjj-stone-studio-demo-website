import { Flag } from "@/components/Flag";
import { CancelledNotice, GatheringSummary } from "@/components/Gathering";
import { Hero } from "@/components/Hero";
import { HomeMotion } from "@/components/HomeMotion";
import { Player } from "@/components/Player";
import { Footer, Header, MobileBar, PreviewBar } from "@/components/Shell";
import { StructuredData } from "@/components/StructuredData";
import type { Site } from "@/lib/facts";
import { fill, formatDate, formatTime, relativeDay } from "@/lib/format";
import { invitePath } from "@/lib/links";
import { href } from "@/lib/routes";
import { nextGathering, type Gathering } from "@/lib/schedule";
import { Community, NextSteps, PastorWelcome, Upcoming } from "./sections";

/** Sunday, as two skies. Each half opens that service. */
function Sunday({ site, gatherings }: { site: Site; gatherings: Gathering[] }) {
  const { t, lang } = site;
  return (
    <div className="sunday-skies">
      {gatherings.map((g) => (
        <a key={g.id} href={invitePath(g.id, lang)} className={`sky ${Number(g.time.slice(0, 2)) < 15 ? "sky-morning" : "sky-evening"}`}>
          <i className="sky-sun" data-drift="22" aria-hidden="true" />
          <span className="sky-time">{formatTime(g.time, lang)}</span>
          <span className="sky-day">{formatDate(g.date, lang)}</span>
          <span className="sky-go">{t.plan}</span>
        </a>
      ))}
    </div>
  );
}

export function Home({ site, now }: { site: Site; now: Date }) {
  const { t, lang } = site;
  const { gathering, alsoThatDay, cancelled } = nextGathering(site.schedule, now);
  const { venue } = site.schedule;
  const m = site.message;
  const both = gathering && venue && !gathering.venueChanged && alsoThatDay.length === 1 ? [gathering, ...alsoThatDay] : null;
  return (
    <>
      <PreviewBar site={site} />
      <Header site={site} here={{ key: "home" }} over />
      <main id="conteudo">
        <Hero site={site} gathering={gathering} now={now} />

        <section className="belong" aria-label={t.sunday.first}>
          <div className="belong-stage wrap">{t.belonging.map((line) => <p key={line}>{line}</p>)}</div>
        </section>

        <section className="sunday" aria-labelledby="t-domingo">
          <div className="wrap sunday-head">
            <h2 id="t-domingo">{t.sunday.title}</h2>
            <div>
              {venue && both ? <p className="sunday-where">{venue.street}{venue.unit ? <><br /><strong>{venue.unit}</strong></> : null}<br />{venue.city}</p> : null}
              <p>{t.sunday.noSignup}</p>
              {gathering?.holiday ? <p className="sunday-holiday">{t.holiday}</p> : null}
              <CancelledNotice site={site} gatherings={cancelled} />
              <p className="actions">
                {venue ? <a className="btn" href={`${href(lang, "visit")}#como-chegar`}>{t.sunday.directions}</a> : null}
                {site.journey.length ? <a className="btn-text" href={`${href(lang, "visit")}#primeiro-domingo`}>{t.journey.teaser}</a> : null}
              </p>
            </div>
          </div>
          {both ? <Sunday site={site} gatherings={both} /> : <div className="wrap"><GatheringSummary site={site} gathering={gathering} also={alsoThatDay} now={now} /></div>}
        </section>

        <PastorWelcome site={site} />

        {m ? (
          <section className="cinema" id="assistir" aria-labelledby="t-assistir">
            <Player videoId={m.videoId} title={m.title} poster={m.photo.src} focus={m.photo.focus} labels={t.watch}>
              <h2 id="t-assistir">{t.watch.title}</h2>
              <p className="cinema-title" lang="pt-BR"><strong>{m.title}</strong><br />{m.speaker}{m.duration ? `, ${m.duration}` : ""}</p>
            </Player>
            <p className="wrap cinema-all"><a className="btn-text" href={href(lang, "messages")}>{t.watch.all}</a></p>
          </section>
        ) : null}

        <Community site={site} />
        <NextSteps site={site} />
        <Upcoming site={site} />

        {site.forms.prayer.visible ? (
          <section className="prayer" aria-labelledby="t-oracao">
            <div className="wrap">
              <h2 id="t-oracao">{t.prayer.title}</h2>
              <p>{t.prayer.who}</p>
              <a className="btn-text" href={href(lang, "prayer")}>{t.prayer.open}</a>
              <Flag show={site.forms.prayer.unconfirmed} need="Aprovar o texto de privacidade e definir quem lê os pedidos" />
            </div>
          </section>
        ) : null}

        <section className="dawn" aria-labelledby="t-convite">
          <i className="dawn-sun" data-drift="14" aria-hidden="true" />
          <div className="wrap">
            <h2 id="t-convite">{t.invite.title}</h2>
            {gathering ? <p>{fill(t.invite.at, { day: relativeDay(gathering.date, now, lang) ?? formatDate(gathering.date, lang), time: formatTime(gathering.time, lang) })}{gathering.holiday ? <><br /><small>{t.holiday}</small></> : null}</p> : null}
            <p className="actions">
              <a className="btn" href={href(lang, "visit")}>{t.plan}</a>
              {site.forms.connect.visible ? <a className="btn-text" href={href(lang, "connect")}>{t.nav.connect}</a> : null}
            </p>
          </div>
        </section>
      </main>
      <Footer site={site} here={{ key: "home" }} />
      <MobileBar site={site} />
      <StructuredData site={site} />
      <HomeMotion />
    </>
  );
}
