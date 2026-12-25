import type { Dictionary } from "@/i18n/pt";
import { giftDate, money, type Gift } from "@/lib/giving";
import type { Lang } from "@/lib/routes";

export type PaperData = Pick<Gift, "cents" | "refunded" | "fund" | "kind" | "rhythm" | "state"> & { name: string; date: string; number?: string; way?: string };
/** The receipt, as paper. The same sheet is the summary before paying and the proof after it. */
export function Paper({ t, lang, gift: g, title, stamp, issuer, headed, children }: { t: Dictionary; lang: Lang; gift: PaperData; title: string; stamp?: string; issuer?: { name: string; ein?: string }; headed?: "h2"; children?: React.ReactNode }) {
  const r = t.receipt;
  const rows: [string, string | undefined][] = [[r.number, g.number], [r.date, giftDate(g.date, lang)], [r.from, g.name], [r.fund, g.fund], [r.way, g.way && (r.ways[g.way as keyof typeof r.ways] ?? r.ways.outro)], [r.rhythm, t.give.rhythms[g.rhythm]]];
  const T = headed ?? "p";
  return (
    <div className="paper">
      <div className="paper-top"><img src="/logo.webp" alt="" width={388} height={389} /><p>{issuer?.name || "Renaissance Church"}{issuer?.ein ? <><br /><small>EIN {issuer.ein}</small></> : null}</p>{stamp ? <strong className="paper-stamp">{stamp}</strong> : null}</div>
      <T className="paper-title">{title}</T>
      <dl>{rows.map(([k, v]) => (v === undefined ? null : <div key={k}><dt>{k}</dt><dd>{v || "\u2014"}</dd></div>))}</dl>
      {g.refunded ? <dl><div><dt>{r.total}</dt><dd>{money(g.cents, lang)}</dd></div><div><dt>{r.refunded}</dt><dd>-{money(g.refunded, lang)}</dd></div></dl> : null}
      <p className="paper-total"><span>{g.refunded ? r.net : r.total}</span><b>{money(g.cents - g.refunded, lang)}</b></p>
      {children}
    </div>
  );
}
