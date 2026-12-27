import art from "@/art/title.json";
import { pt } from "@/i18n/pt";
import type { Site } from "@/lib/facts";
import { formatDate, formatTime, relativeDay } from "@/lib/format";
import { href } from "@/lib/routes";
import type { Gathering } from "@/lib/schedule";
import { Kinetic } from "./Kinetic";
import { Tick, Wall } from "./Stage";

/** RECOMEÇOS, letter by letter: they rise when the page opens and part when it scrolls. */
const Letters = ({ kind }: { kind: "wide" | "tall" }) => (
  <div className={`letters letters-${kind}`}>
    {art[kind].letters.map((l, i) => (
      <svg key={i} viewBox={`0 0 ${l.w} ${art[kind].h}`} preserveAspectRatio="none" style={{ flexGrow: l.w, "--n": i, "--from": i - 4 } as React.CSSProperties}><path d={l.d} /></svg>
    ))}
  </div>
);

export function Hero({ site, gathering, now }: { site: Site; gathering: Gathering | null; now: Date }) {
  const { t, lang, message } = site;
  const { venue } = site.schedule;
  const day = gathering && (relativeDay(gathering.date, now, lang) ?? formatDate(gathering.date, lang));
  return (
    <section className="hero" aria-labelledby="t-hero">
      <Wall />
      <Kinetic />
      <Tick />
      <div className="hero-title">
        <h1 id="t-hero" className="sr">{t.title.join(" ")}</h1>
        <div aria-hidden="true">
          <span className="script hero-script">{pt.title[0].toLowerCase()}</span>
          <Letters kind="wide" /><Letters kind="tall" />
          {lang === "pt" ? null : <p className="hero-translation">{t.title.join(" ")}</p>}
        </div>
      </div>
      <div className="hero-foot">
        <p className="hero-sub">{t.sub}</p>
        <p className="hero-actions">
          <a className="btn btn-light" href={href(lang, "visit")}>{t.plan}</a>
          {message ? <a className="btn-text" href="#assistir">{t.watchOne}</a> : null}
        </p>
      </div>
      <ul className="desk">
        {gathering ? <li><a className="hero-next" href={href(lang, "visit")}><span>{gathering.phase === "started" ? t.started : gathering.holiday ? t.usual : t.next}</span><strong>{day}, {formatTime(gathering.time, lang)}</strong>{gathering.holiday ? <small>{t.holiday}</small> : null}</a></li> : null}
        {venue ? <li><a href={`${href(lang, "visit")}#como-chegar`}><span>{t.sunday.directions}</span><strong>{venue.street}</strong>{venue.unit ? <small>{venue.unit}</small> : null}</a></li> : null}
        {message ? <li><a href={href(lang, "messages", message.slug)}><span>{t.bar.watch}</span><strong lang="pt-BR">{message.title}</strong><small>{message.speaker}</small></a></li> : null}
        {site.giving.visible ? <li><a href={href(lang, "give")}><span>{t.nav.give}</span><strong>{t.give.title}</strong></a></li> : site.contact.value ? <li><a href={site.contact.value.href}><span>{t.bar.call}</span><strong>{site.contact.value.phone}</strong></a></li> : null}
      </ul>
    </section>
  );
}
