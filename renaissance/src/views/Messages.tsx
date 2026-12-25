import { notFound } from "next/navigation";
import { Flag } from "@/components/Flag";
import { Library } from "@/components/Library";
import { Player } from "@/components/Player";
import { Shell } from "@/components/Shell";
import { MessageData } from "@/components/StructuredData";
import { cover } from "@/content/covers";
import type { ShownMessage, Site } from "@/lib/facts";
import { href } from "@/lib/routes";

const row = (site: Site, m: ShownMessage) => ({ slug: m.slug, href: href(site.lang, "messages", m.slug), title: m.title, speaker: m.speaker, series: m.series, duration: m.duration, topics: m.topics, photo: cover(m.slug) ?? m.photo.src, focus: m.photo.focus, unconfirmed: m.unconfirmed });

export function Messages({ site }: { site: Site }) {
  const { t } = site;
  return (
    <Shell site={site} here={{ key: "messages" }} tone="dark">
      <div className="wrap messages-head"><h1>{t.library.title}</h1><p>{t.library.lead}</p></div>
      <div className="wrap"><Library rows={site.messages.map((m) => row(site, m))} labels={t.library} /></div>
    </Shell>
  );
}

export function MessagePage({ site, slug, origin }: { site: Site; slug: string; origin: string }) {
  const { t, lang } = site;
  const m = site.messages.find((x) => x.slug === slug);
  if (!m) notFound();
  const others = site.messages.filter((x) => x.slug !== slug);
  const same = m.series ? others.filter((x) => x.series === m.series) : [];
  const more = (same.length ? same : others).slice(0, 3);
  return (
    <Shell site={site} here={{ key: "messages", item: slug }} tone="dark">
      <div className="cinema cinema-page">
        <Player videoId={m.videoId} title={m.title} poster={m.photo.src} focus={m.photo.focus} morph={`m-${m.slug}`} labels={t.watch}>
          <h1 lang="pt-BR">{m.title}</h1>
          <p className="cinema-title" lang="pt-BR">{[m.speaker, m.series, m.duration].filter(Boolean).join(" · ")}</p>
          <Flag show={m.unconfirmed} need="Título, pregador e permissão desta mensagem" />
        </Player>
      </div>
      {m.summary ? <p className="wrap message-summary">{m.summary}</p> : null}
      {m.transcript ? <details className="wrap transcript"><summary>{t.library.transcript}</summary><div lang="pt-BR">{m.transcript.map((p) => <p key={p}>{p}</p>)}</div></details> : null}
      {more.length ? (
        <section className="wrap more" aria-labelledby="t-mais">
          <h2 id="t-mais">{same.length ? t.library.related : t.library.other}</h2>
          <ul lang="pt-BR">{more.map((x) => <li key={x.slug}><a href={href(lang, "messages", x.slug)}>{x.title}<small>{x.speaker}{x.duration ? `, ${x.duration}` : ""}</small></a></li>)}</ul>
        </section>
      ) : null}
      <p className="wrap more-all"><a className="btn-text" href={href(lang, "messages")}>{t.library.back}</a></p>
      <MessageData site={site} message={m} origin={origin} />
    </Shell>
  );
}

export function Live({ site }: { site: Site }) {
  const { t, live, message } = site;
  if (!live && !site.preview) notFound();
  return (
    <Shell site={site} here={{ key: "live" }} tone="dark">
      <div className="cinema cinema-page">
        {live ? (
          <Player videoId={live.videoId} title={t.live.title} poster="/fotos/bracos.webp" labels={{ ...t.watch, play: t.live.play }}><h1>{t.live.on}</h1></Player>
        ) : (
          <div className="wrap messages-head">
            <h1>{t.live.off}</h1><p>{t.live.offLead}</p>
            <Flag show need="Quando não há transmissão, esta página não aparece no site público. A igreja liga a transmissão no painel." />
            {message ? <p className="actions"><a className="btn btn-light" href={href(site.lang, "messages", message.slug)}>{t.watchOne}</a></p> : null}
          </div>
        )}
      </div>
    </Shell>
  );
}
