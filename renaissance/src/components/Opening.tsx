import type { Site } from "@/lib/facts";
import { formatTime, relativeDay, formatDate } from "@/lib/format";
import { VISIT } from "@/lib/links";
import type { Gathering } from "@/lib/schedule";
import { Flag } from "./Flag";
import { Header } from "./Shell";

type Props = { site: Site; gathering: Gathering | null; now: Date };

function Copy({ site, gathering, now, echo }: Props & { echo?: boolean }) {
  const Headline = echo ? "p" : "h1";
  const day = gathering && (relativeDay(gathering.date, now) ?? formatDate(gathering.date));
  return (
    <div className="wrap opening-copy">
      <div className="opening-text">
        <Headline className="display">
          <span>Um Lugar de</span> <span>Recomeços</span>
        </Headline>
        <p className="opening-sub">Uma igreja brasileira em Marlborough,{"\u00a0"}MA.</p>
        {gathering ? (
          <p className="opening-next">
            {gathering.phase === "started" ? "Culto de hoje, começou às " : `Próximo culto: ${day}, `}
            <span className="nowrap">{gathering.phase === "started" ? "" : "às "}{formatTime(gathering.time)}</span>
            <Flag show={site.unconfirmed.services} />
          </p>
        ) : null}
        <p className="actions">
          <a className="button" href={VISIT}>Planeje sua visita</a>
          <a className="link" href={site.message.value?.href ?? site.youtube}>Assistir a uma mensagem</a>
        </p>
      </div>
    </div>
  );
}

/** Morning light through church windows, falling across a wall. No photography needed. */
function WindowLight() {
  const arch = "M0 300V60a60 60 0 0 1 120 0v240z";
  return (
    <svg className="window-light" viewBox="0 0 520 420" preserveAspectRatio="xMaxYMin meet">
      <defs>
        <linearGradient id="luz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.6" stopColor="#fffaf0" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fffaf0" stopOpacity="0" />
        </linearGradient>
        <filter id="suave" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6" /></filter>
        <mask id="caixilho" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="300">
          <path d={arch} fill="#fff" />
          <path d="M60 0v300M0 62h120M0 142h120M0 222h120" stroke="#000" strokeWidth="7" />
        </mask>
      </defs>
      <g transform="translate(150 30) skewX(-20) skewY(9)" filter="url(#suave)">
        {[0, 146, 292].map((x) => (
          <g key={x} transform={`translate(${x} 0)`} mask="url(#caixilho)"><path d={arch} fill="url(#luz)" /></g>
        ))}
      </g>
    </svg>
  );
}

/**
 * RECOMEÇO. The church's own round logo covers a disc of light; scrolling moves the logo away
 * and the light opens over the page. The copy exists twice, once for the dark
 * and once for the light, so letters change colour exactly where light falls and
 * contrast never drops. The second copy is hidden from assistive technology.
 */
export function Opening(props: Props) {
  return (
    <div className="opening">
      <div className="opening-stage">
        <div className="corona" aria-hidden="true" />
        <Header site={props.site} here="home" />
        <Copy {...props} />
        <div className="opening-light" aria-hidden="true" inert>
          <WindowLight />
          <img className="moon" src="/logo.webp" alt="" width={388} height={388} />
          <Copy {...props} echo />
        </div>
      </div>
    </div>
  );
}
