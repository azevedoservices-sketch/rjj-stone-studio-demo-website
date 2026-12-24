import type { Site } from "@/lib/facts";
import { formatDate, formatTime, relativeDay } from "@/lib/format";
import { href, type Lang } from "@/lib/routes";
import type { Gathering } from "@/lib/schedule";
import { Countdown } from "./Countdown";

const ALT: Record<Lang, string> = {
  pt: "Pr. Moabe Azevedo, de braços abertos, durante uma mensagem na Renaissance Church",
  en: "Pr. Moabe Azevedo with open arms during a message at Renaissance Church",
  es: "Pr. Moabe Azevedo con los brazos abiertos durante un mensaje en Renaissance Church",
};

export function Hero({ site, gathering, now }: { site: Site; gathering: Gathering | null; now: Date }) {
  const { t, lang } = site;
  const day = gathering && (relativeDay(gathering.date, now, lang) ?? formatDate(gathering.date, lang));
  return (
    <section className="hero" aria-labelledby="t-hero">
      <div className="hero-stage">
        <div className="hero-sky" aria-hidden="true">
          <div className="hero-corona" />
          <div className="hero-sun" />
          <div className="hero-moon" />
        </div>
        <div className="hero-figure">
          <img
            className="hero-pastor"
            src="/pastor-1575.webp"
            srcSet="/pastor-900.webp 900w, /pastor-1575.webp 1575w"
            sizes="(min-width: 900px) min(80vw, 128svh), 165vw"
            width={1575} height={705} fetchPriority="high"
            alt={ALT[lang]}
          />
        </div>
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-day" aria-hidden="true" />
        <div className="hero-copy wrap">
          <h1 id="t-hero" style={{ "--w1": t.titleWidth[0], "--w2": t.titleWidth[1] } as React.CSSProperties}><span>{t.title[0]}</span> <span>{t.title[1]}</span></h1>
          <div className="hero-foot">
            <p className="hero-sub">{t.sub}</p>
            <p className="hero-actions">
              <a className="btn btn-light" href={href(lang, "visit")}>{t.plan}</a>
              <a className="btn-text" href="#assistir">{t.watchOne}</a>
            </p>
            {gathering ? (
              <div className="hero-next">
                <p>{gathering.phase === "started" ? t.started : gathering.holiday ? t.usual : t.next}<br /><strong>{day}, {formatTime(gathering.time, lang)}</strong></p>
                {gathering.phase === "upcoming" ? <Countdown startsAt={gathering.startsAt} now={now.getTime()} units={t.units} /> : null}
                {gathering.holiday ? <p className="hero-holiday">{t.holiday}</p> : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
