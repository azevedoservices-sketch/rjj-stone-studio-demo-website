"use client";
import { useMemo, useState } from "react";

export type Row = { slug: string; href: string; title: string; speaker: string; series?: string; duration?: string; topics?: string[]; photo: string; focus?: string; unconfirmed: boolean };
type Labels = { search: string; all: string; series: string; speaker: string; topic: string; none: string; clear: string; count: string; one: string };

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function filterRows(rows: Row[], q: string, series: string, speaker: string, topic: string) {
  const words = plain(q).split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    const text = plain([r.title, r.speaker, r.series, ...(r.topics ?? [])].join(" "));
    return words.every((w) => text.includes(w)) && (!series || r.series === series) && (!speaker || r.speaker === speaker) && (!topic || r.topics?.includes(topic));
  });
}
const unique = (list: (string | undefined)[]) => [...new Set(list.filter((x): x is string => Boolean(x)))];

export function Library({ rows, labels }: { rows: Row[]; labels: Labels }) {
  const [q, setQ] = useState("");
  const [series, setSeries] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [topic, setTopic] = useState("");
  const shown = useMemo(() => filterRows(rows, q, series, speaker, topic), [rows, q, series, speaker, topic]);
  const filters = [
    { label: labels.series, value: series, set: setSeries, options: unique(rows.map((r) => r.series)) },
    { label: labels.speaker, value: speaker, set: setSpeaker, options: unique(rows.map((r) => r.speaker)) },
    { label: labels.topic, value: topic, set: setTopic, options: unique(rows.flatMap((r) => r.topics ?? [])) },
  ].filter((f) => f.options.length > 1);
  return (
    <div className="library">
      <form className="library-tools" role="search" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
        <label><span>{labels.search}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {filters.map((f) => (
          <label key={f.label}><span>{f.label}</span>
            <select value={f.value} onChange={(e) => f.set(e.target.value)}>
              <option value="">{labels.all}</option>
              {f.options.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        ))}
      </form>
      <p role="status" className="library-count">{shown.length === 0 ? labels.none : shown.length === 1 ? labels.one : labels.count.replace("{n}", String(shown.length))}</p>
      {shown.length === 0 && rows.length ? <button type="button" className="btn btn-light" onClick={() => { setQ(""); setSeries(""); setSpeaker(""); setTopic(""); }}>{labels.clear}</button> : null}
      <ul className="library-list" lang="pt-BR">
        {shown.map((r) => (
          <li key={r.slug}>
            <a href={r.href}>
              <img src={r.photo} alt="" loading="lazy" style={{ objectPosition: r.focus, viewTransitionName: `m-${r.slug}` }} />
              <span className="library-title">{r.title}</span>
              <span className="library-meta">{[r.speaker, r.series, r.duration].filter(Boolean).join(" · ")}</span>
              {r.unconfirmed ? <span className="flag"><b>Precisa de confirmação</b></span> : null}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
