import { Flag } from "@/components/Flag";
import type { Site } from "@/lib/facts";
import { href } from "@/lib/routes";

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
        {community.map((p, i) => (
          <li key={p.src}>
            <figure data-drift={[0, 7, 3, 9, 4][i % 5]}>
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
