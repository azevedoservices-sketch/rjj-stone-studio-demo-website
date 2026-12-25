import type { Dictionary } from "@/i18n/pt";
import { giftDate, money, type Gift } from "@/lib/giving";
import type { Lang } from "@/lib/routes";
import { Digits } from "./Digits";
import { Tilt } from "./Tilt";

export type PaperData = Pick<Gift, "cents" | "refunded" | "fund" | "kind" | "rhythm" | "state"> & { name?: string; date: string; number?: string; way?: string };
/** The ticket. The same one is filled in before paying and is the receipt after it. Needs a DigitSheet on the page. */
export function Paper({ t, lang, gift: g, title, stamp, issuer, headed, children }: { t: Dictionary; lang: Lang; gift: PaperData; title: string; stamp?: string; issuer?: { name: string; ein?: string }; headed?: "h2"; children?: React.ReactNode }) {
  const r = t.receipt, sum = money(g.cents - g.refunded, lang);
  const rows: [string, string | undefined][] = [[r.number, g.number], [r.from, g.name], [r.fund, g.fund], [r.rhythm, t.give.rhythms[g.rhythm]], [r.date, giftDate(g.date, lang)], [r.way, g.way && (r.ways[g.way as keyof typeof r.ways] ?? r.ways.outro)], ...(g.refunded ? [[r.total, money(g.cents, lang)], [r.refunded, `-${money(g.refunded, lang)}`]] as [string, string][] : [])];
  const T = headed ?? "p";
  return (
    <Tilt>
      <div className="paper">
        <div className="paper-face">
          <span className="paper-foil" aria-hidden="true" />
          <div className="paper-top"><img src="/logo.webp" alt="" width={388} height={389} /><p>{issuer?.name || "Renaissance Church"}{issuer?.ein ? <><br /><small>EIN {issuer.ein}</small></> : null}</p>{stamp ? <strong className="paper-stamp">{stamp}</strong> : null}</div>
          <T className="paper-title">{title}</T>
          <p className="paper-total"><span className="sr">{g.refunded ? r.net : r.total}: {sum}</span><Digits text={sum.replace(/[^\d.,]/g, "")} /></p>
        </div>
        <div className="paper-body">
          <dl>{rows.map(([k, v]) => (v === undefined ? null : <div key={k}><dt>{k}</dt><dd>{v || "\u2014"}</dd></div>))}</dl>
          {children}
        </div>
      </div>
    </Tilt>
  );
}
