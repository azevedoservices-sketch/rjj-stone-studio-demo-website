import { Flag } from "@/components/Flag";
import { CancelledNotice, GatheringSummary } from "@/components/Gathering";
import { Hero } from "@/components/Hero";
import { Countdown } from "@/components/Countdown";
import { Rail } from "@/components/Rail";
import { Footer, Header, MobileBar, PreviewBar } from "@/components/Shell";
import { MESSAGES, SUNDAY, Tick, Wall, Word } from "@/components/Stage";
import { StructuredData } from "@/components/StructuredData";
import { cover } from "@/content/covers";
import type { Site } from "@/lib/facts";
import { fill, formatDate, formatTime, relativeDay } from "@/lib/format";
import { invitePath } from "@/lib/links";
import { href } from "@/lib/routes";
import { nextGathering } from "@/lib/schedule";
import { GiveTeaser } from "./Give";
import { NextSteps, PastorWelcome, People, Upcoming } from "./sections";

const VERBS = ["amar", "conectar", "discipular", "servir", "adorar"];
/** Five words. Each one folds as the next arrives, with the browser's own scrolling. */
function Verbs({ site }: { site: Site }) {
  return (
    <section className="verbs" aria-label={site.t.verbs.join(", ")}>
      {VERBS.map((v, i) => (
        <div key={v} className={`verb verb-${v}`} style={{ "--n": i, "--k": 4 * i - (i * (i - 1)) / 2 } as React.CSSProperties}>
          <Word name={v} />
          {site.lang === "pt" ? null : <p aria-hidden="true">{site.t.verbs[i]}</p>}
        </div>
      ))}
    </section>
  );
}

function Watch({ site }: { site: Site }) {
  const { t, lang, messages } = site;
  if (messages.length === 0) return null;
  return (
    <section className="watch" id="assistir" aria-labelledby="t-assistir">
      <h2 id="t-assistir" className="sr">{t.library.title}</h2>
      <div className="wrap"><Word name={MESSAGES[lang]} className="watch-word" /></div>
      <p className="wrap watch-lead">{t.watch.title}</p>
      <Rail label={t.library.title} prev={t.journey.prev} next={t.journey.next}>
        {messages.slice(0, 8).map((m) => {
          const art = cover(m.slug);
          return (
            <li key={m.slug} lang="pt-BR"><a href={href(lang, "messages", m.slug)}>
              {art ? <img src={art} alt="" width={670} height={670} loading="lazy" style={{ viewTransitionName: `m-${m.slug}` }} /> : <span className="cover" aria-hidden="true">{m.title}</span>}
              <h3>{m.title}</h3><p>{m.speaker}{m.duration ? `, ${m.duration}` : ""}</p><Flag show={m.unconfirmed} />
            </a></li>
          );
        })}
      </Rail>
      <p className="wrap"><a className="btn btn-light" href={href(lang, "messages")}>{t.watch.all}</a></p>
    </section>
  );
}

export function Home({ site, now }: { site: Site; now: Date }) {
  const { t, lang } = site;
  const { gathering, alsoThatDay, cancelled } = nextGathering(site.schedule, now);
  const { venue } = site.schedule;
  const both = gathering && venue && !gathering.venueChanged && alsoThatDay.length === 1 ? [gathering, ...alsoThatDay] : null;
  return (
    <>
      <PreviewBar site={site} />
      <div className="header-anchor"><Header site={site} here={{ key: "home" }} over /></div>
      <main id="conteudo">
        <div className="opening">
          <span className="wall-mark" data-wall-mark aria-hidden="true" />
          <Hero site={site} gathering={gathering} now={now} />
          <People site={site} />
        </div>
        <Verbs site={site} />

        <section className="sunday" aria-labelledby="t-domingo">
          <h2 id="t-domingo" className="sr">{t.sunday.title}</h2>
          <div className="sunday-poster wrap">
            <Word name={SUNDAY[lang]} className="sunday-word" />
            <span className="script sunday-script" aria-hidden="true">{t.sunday.script}</span>
            {both ? <p className="sunday-hours">{both.map((g) => <a key={g.id} href={invitePath(g.id, lang)} aria-label={`${formatTime(g.time, lang)}, ${formatDate(g.date, lang)}`}>{formatTime(g.time, lang)}</a>)}</p> : null}
          </div>
          <div className="wrap sunday-body">
            <div>
              {venue && both ? <address>{venue.street}<br />{venue.unit ? <>{venue.unit}, </> : null}{venue.city}</address> : <GatheringSummary site={site} gathering={gathering} also={alsoThatDay} now={now} />}
              {gathering?.phase === "upcoming" ? <Countdown startsAt={gathering.startsAt} now={now.getTime()} units={t.units} /> : null}
            </div>
            <div>
              <p>{t.sunday.noSignup}</p>
              {both && gathering?.holiday ? <p className="sunday-holiday">{t.holiday}</p> : null}
              <CancelledNotice site={site} gatherings={cancelled} />
              <p className="actions">
                {venue ? <a className="btn" href={`${href(lang, "visit")}#como-chegar`}>{t.sunday.directions}</a> : null}
                {site.journey.length ? <a className="btn-text" href={`${href(lang, "visit")}#primeiro-domingo`}>{t.journey.teaser}</a> : null}
              </p>
            </div>
          </div>
        </section>

        <Watch site={site} />
        <PastorWelcome site={site} />
        <GiveTeaser site={site} now={now} />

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

        <section className="out" aria-labelledby="t-convite">
          <Wall />
          <Tick />
          <div className="ring">
            <h2 id="t-convite" className="script">{t.invite.title}</h2>
            {gathering ? <p>{fill(t.invite.at, { day: relativeDay(gathering.date, now, lang) ?? formatDate(gathering.date, lang), time: formatTime(gathering.time, lang) })}{gathering.holiday ? <><br /><small>{t.holiday}</small></> : null}</p> : null}
            <a className="btn btn-light" href={href(lang, "visit")}>{t.plan}</a>
            {site.forms.connect.visible ? <a className="btn-text" href={href(lang, "connect")}>{t.nav.connect}</a> : null}
          </div>
        </section>
      </main>
      <Footer site={site} here={{ key: "home" }} />
      <MobileBar site={site} />
      <StructuredData site={site} />
    </>
  );
}
