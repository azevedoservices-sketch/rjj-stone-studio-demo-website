import { Flag } from "@/components/Flag";
import { Wall } from "@/components/Stage";
import type { Site } from "@/lib/facts";
import { formatInstant } from "@/lib/format";
import { href, type RouteKey } from "@/lib/routes";

/** The pastor, in his own words. Nothing here is written for him. */
export function PastorWelcome({ site }: { site: Site }) {
  const { t, portrait, welcome } = site;
  if (!welcome.value && !welcome.unconfirmed) return null;
  const w = welcome.value;
  return (
    <section className="pastor" aria-labelledby="t-pastor">
      <div className="pastor-grid wrap">
        {portrait.value ? (
          <figure>
            <img src={portrait.value.src} alt={portrait.value.alt} width={portrait.value.width} height={portrait.value.height} style={{ objectPosition: portrait.value.focus }} loading="lazy" />
            <Flag show={portrait.unconfirmed} need="Retrato do pastor. Esta foto é só uma sugestão, da capa de uma mensagem." />
          </figure>
        ) : null}
        <div className="pastor-text">
          <h2 id="t-pastor">{t.welcome.title}</h2>
          {w ? (
            <>
              <blockquote>{w.paragraphs.map((p) => <p key={p}>{p}</p>)}</blockquote>
              {w.signature ? <img className="pastor-signature" src={w.signature.src} alt={w.signature.alt} width={w.signature.width} height={w.signature.height} loading="lazy" /> : null}
              <p className="pastor-name">{w.name}{w.role ? <><br /><span>{w.role}</span></> : null}</p>
              {w.videoId ? <a className="btn-text" href={`https://www.youtube.com/watch?v=${w.videoId}`}>{t.welcome.video}</a> : null}
              {w.transcript ? <details><summary>{t.welcome.transcript}</summary>{w.transcript.map((p) => <p key={p}>{p}</p>)}</details> : null}
              <Flag show={welcome.unconfirmed} />
            </>
          ) : (
            <div className="pastor-ask">
              <p>{t.welcome.question}</p>
              <Flag show need="A resposta dele, com as palavras dele. Também cabem aqui a assinatura e um vídeo curto." />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function Community({ site, page }: { site: Site; page?: boolean }) {
  const { t, community } = site;
  if (community.length === 0) return null;
  const H = page ? "h1" : "h2";
  return (
    <section className="life" aria-labelledby="t-comunidade">
      <div className="wrap life-head"><H id="t-comunidade">{t.community.title}</H><p>{t.community.lead}</p></div>
      <ul className="life-wall" data-n={community.length}>
        {community.map((p) => (
          <li key={p.src}>
            <figure>
              <img src={p.src} alt={p.alt} width={p.width} height={p.height} style={{ objectPosition: p.focus }} loading="lazy" />
            </figure>
            <Flag show={p.unconfirmed} need="Permissão de quem aparece na foto" />
          </li>
        ))}
      </ul>
      <p className="wrap life-more">
        {page ? null : site.preview || site.ministries.length ? <a className="btn" href={href(site.lang, "community")}>{t.nav.community}</a> : null}
        <a className="btn-text" href={site.instagram}>{t.community.instagram}</a>
      </p>
    </section>
  );
}

/** What is coming up. Only the next three; expired ones are already gone. */
export function Upcoming({ site }: { site: Site }) {
  const { t, lang, events } = site;
  if (events.length === 0) return null;
  return (
    <section className="upcoming" aria-labelledby="t-eventos">
      <div className="wrap">
        <h2 id="t-eventos">{t.events.title}</h2>
        <ul className="events">
          {events.slice(0, 3).map((e) => (
            <li key={e.slug}><a href={href(lang, "events", e.slug)}>
              <time dateTime={e.startsAt}>{formatInstant(e.startsAt, lang)}</time><h3>{e.title}</h3>{e.kind === "aviso" ? <span>{t.events.notice}</span> : null}{e.place ? <span>{e.place}</span> : null}<Flag show={e.unconfirmed} />
            </a></li>
          ))}
        </ul>
        {events.length > 3 ? <a className="btn-text" href={href(lang, "events")}>{t.events.back}</a> : null}
      </div>
    </section>
  );
}

/** Every choice leads to a page that exists today. The others stay out. */
export function NextSteps({ site }: { site: Site }) {
  const { t, lang } = site;
  const know: RouteKey | null = site.about.value ? "about" : site.community.length ? "community" : null;
  const steps: [string, RouteKey | null][] = [
    [t.steps.visit, "visit"],
    [t.steps.watch, site.messages.length ? "messages" : null],
    [t.steps.know, know],
    [t.steps.belong, site.forms.connect.visible ? "connect" : null],
    [t.steps.pray, site.forms.prayer.visible ? "prayer" : null],
    [t.steps.give, site.giving.visible ? "give" : null],
    [t.steps.talk, site.contact.value ? "contact" : null],
  ];
  return (
    <section className="steps" aria-labelledby="t-participar">
      <div className="wrap">
        <h2 id="t-participar">{t.steps.title}</h2>
        <ul>{steps.map(([label, to]) => (to ? <li key={label}><a href={href(lang, to)}>{label}</a></li> : null))}</ul>
      </div>
    </section>
  );
}

const SAY = { igreja: "SOMOS IGREJA ".repeat(5), familia: "SOMOS FAMÍLIA ".repeat(5) };

/** The church's own wall, with its own posts passing over it. */
export function People({ site }: { site: Site }) {
  const posts = site.collage.slice(0, 7);
  return (
    <section className="people" data-posts={posts.length} aria-labelledby="t-familia">
      <div className="people-stage">
        <Wall tone="agua" />
        <div className="people-rows" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i}>{i % 2 ? SAY.familia : SAY.igreja}</div>)}</div>
      </div>
      <div className="people-title"><h2 id="t-familia" className="script">{site.t.family[0]}<br />{site.t.family[1]}</h2></div>
      {posts.map((p) => (
        <figure className="post" key={p.src}><img src={p.src} alt={p.alt} width={p.width} height={p.height} loading="lazy" /><Flag show={p.unconfirmed} need="Permissão de quem aparece" /></figure>
      ))}
    </section>
  );
}
