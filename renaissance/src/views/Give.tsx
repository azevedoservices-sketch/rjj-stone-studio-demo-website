import { notFound } from "next/navigation";
import { Flag } from "@/components/Flag";
import { DigitSheet } from "@/components/Digits";
import { GivePick } from "@/components/GivePick";
import { GiveForm, Manage, MineForm } from "@/components/GiveForm";
import { Paper } from "@/components/Paper";
import { Shell } from "@/components/Shell";
import { Tick, Wall } from "@/components/Stage";
import type { Site } from "@/lib/facts";
import { fill } from "@/lib/format";
import { giftDate, giftDay, money, net, type Gift } from "@/lib/giving";
import type { Mine } from "@/lib/gifts";
import { href } from "@/lib/routes";

const NEED = "Conta Stripe da igreja, nome legal, EIN, o texto do recibo conferido pelo contador e a aprovação para receber com Apple Pay";

/** The stage: the wall of lights, with the amount or the thanks on it, and the ticket. */
const Stage = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <section className={`stage ${className}`}><Wall /><Tick /><DigitSheet />{children}</section>;

export function GivePage({ site, now, start = "" }: { site: Site; now: Date; start?: string }) {
  const { t, lang, giving, zelle } = site;
  if (!giving.visible) notFound();
  return (
    <Shell site={site} here={{ key: "give" }} over>
      <Stage>
        <GiveForm t={t} lang={lang} funds={giving.funds} percent={giving.feePercent} fixed={giving.feeFixed} works={giving.works} applePay={giving.applePay} today={now.toISOString()} start={start} issuer={{ name: giving.legalName, ein: giving.ein }}>
          <p className="actions"><a className="btn-text" href={href(lang, "mine")}>{t.give.have} {t.nav.mine}</a>{giving.works ? null : <a className="btn-text" href={href(lang, "receipt")}>{t.receipt.seeSample}</a>}</p>
          <Flag show={giving.unconfirmed} need={NEED} />
        </GiveForm>
        <noscript><p className="form-closed wrap">{t.give.noscript}</p></noscript>
      </Stage>
      {zelle.value || zelle.unconfirmed ? <section className="give-zelle"><div className="wrap"><h2>{t.give.zelle}</h2><p>{t.give.zelleText}</p>{zelle.value ? <p className="give-zelle-to">{zelle.value}</p> : null}<Flag show={zelle.unconfirmed} need="Telefone ou e-mail do Zelle, se a igreja usa" /></div></section> : null}
    </Shell>
  );
}

const SAMPLE = { cents: 10000, refunded: 0, kind: "oferta", rhythm: "month", state: "paga", way: "cartao", number: "RC-0000-000000" } as const;
export function ReceiptPage({ site, now, result }: { site: Site; now: Date; result: Gift | "waiting" | null | "none" }) {
  const { t, lang, giving } = site, r = t.receipt;
  const issuer = { name: giving.legalName, ein: giving.ein };
  if (result === "none") {
    // Someone who only wants to see what it looks like, while payments are still off.
    if (!giving.visible || giving.works) notFound();
    return (
      <Shell site={site} here={{ key: "receipt" }} over>
        <Stage><div className="stage-one wrap"><div><h1>{r.titleGift}</h1><p className="form-closed">{r.sampleText}</p><p className="actions"><a className="btn-text" href={href(lang, "give")}>{t.give.title}</a></p></div>
          <Paper t={t} lang={lang} title={r.titleGift} headed="h2" stamp={r.sample} issuer={issuer} gift={{ ...SAMPLE, fund: giving.funds[0]?.name ?? "", name: "Maria Exemplo", date: now.toISOString() }}><p className="paper-legal">{r.legal}</p></Paper></div></Stage>
      </Shell>
    );
  }
  if (result === null || result === "waiting") return (
    <Shell site={site} here={{ key: "receipt" }}>
      <div className="wrap page-intro"><h1>{result ? r.waiting : r.unknown}</h1><p className="lead">{result ? r.waitingText : r.unknownText}</p><p className="actions">{result ? null : <a className="btn" href="">{r.again}</a>}<a className="btn-text" href={href(lang, "contact")}>{t.nav.contact}</a></p></div>
    </Shell>
  );
  const g = result, gift = g.kind === "oferta";
  return (
    <Shell site={site} here={{ key: "receipt" }} over>
      <Stage className="stage-issued"><div className="stage-one wrap">
        <div>
          <h1>{fill(r.thanks, { name: g.name.split(" ")[0] })}</h1>
          <p className="give-big">{gift ? r.saved : r.savedPay}</p>
          <p className="actions"><a className="btn btn-give" href={`/recibo/${g.token}`}>{r.pdf}</a></p>
          <p className="stage-note">{giving.email ? fill(r.mail, { email: g.email }) : r.mailSoon}</p>
          {g.rhythm === "once" ? null : <p className="stage-note">{t.give.repeat} <a className="btn-text" href={href(lang, "mine")}>{t.nav.mine}</a></p>}
        </div>
        <Paper t={t} lang={lang} title={gift ? r.titleGift : r.titlePay} headed="h2" stamp={r.states[g.state]} issuer={issuer} gift={g}><p className="paper-legal">{gift ? r.legal : r.legalPay}</p></Paper>
      </div></Stage>
    </Shell>
  );
}

export function MinePage({ site, mine, asked }: { site: Site; mine: Mine | null; asked: boolean }) {
  const { t, lang, giving } = site, m = t.mine;
  if (!giving.visible && !mine) notFound();
  if (!mine) return (
    <Shell site={site} here={{ key: "mine" }}>
      <div className="wrap page-intro form-page">
        <div><h1>{m.title}</h1><p className="lead">{asked ? m.expired : m.lead}</p></div>
        <div><MineForm t={t} lang={lang} works={giving.works && giving.email} /></div>
      </div>
    </Shell>
  );
  const years = [...new Set(mine.gifts.map((g) => giftDay(g.date).slice(0, 4)))];
  return (
    <Shell site={site} here={{ key: "mine" }}>
      <div className="wrap page-intro mine">
        <h1>{m.title}</h1>
        {mine.gifts.length ? null : <p className="lead">{m.none}</p>}
        {mine.repeating.length ? (
          <section><h2>{m.repeating}</h2>
            <ul className="mine-list">{mine.repeating.map((s) => (
              <li key={s.gift} className="mine-repeat"><p><b>{money(s.cents, lang)}</b> {s.fund}, {t.give.rhythms[s.rhythm].toLowerCase()}<br /><span>{s.failing ? m.failing : fill(s.ending ? m.ending : m.next, { date: giftDate(s.next, lang) })}</span></p><div><Manage t={t} lang={lang} chave={mine.key} gift={s.gift} /></div></li>
            ))}</ul>
          </section>
        ) : null}
        {years.map((y) => {
          const list = mine.gifts.filter((g) => giftDay(g.date).startsWith(y));
          return (
            <section key={y}>
              <div className="mine-year"><h2>{y}</h2><p>{fill(t.receipt.yearTotal, { year: y })}: <b>{money(list.reduce((n, g) => n + (g.kind === "oferta" ? net(g) : 0), 0), lang)}</b></p>
                <a className="btn" href={`/recibo/anual?ano=${y}&lang=${lang}&chave=${mine.key}`}>{fill(t.receipt.year, { year: y })}</a></div>
              <ul className="mine-list">{list.map((g) => (
                <li key={g.id}><a href={`/recibo/${g.token}`}><span>{giftDate(g.date, lang)}</span><b>{money(g.cents - g.refunded, lang)}</b><span>{g.fund}{g.state === "paga" ? "" : `. ${t.receipt.states[g.state]}`}</span><span>{g.number}</span></a></li>
              ))}</ul>
            </section>
          );
        })}
      </div>
    </Shell>
  );
}

/** The invitation on the home page. */
export function GiveTeaser({ site, now }: { site: Site; now: Date }) {
  const { t, lang, giving } = site;
  if (!giving.visible) return null;
  return (
    <section className="tease" aria-labelledby="t-ofertar">
      <DigitSheet />
      <GivePick t={t} lang={lang} to={href(lang, "give")} mine={href(lang, "mine")} issuer={{ name: giving.legalName, ein: giving.ein }} gift={{ cents: 5000, refunded: 0, kind: "oferta", state: "paga", rhythm: "once", fund: giving.funds.map((f) => f.name).join(" · "), date: now.toISOString() }}>
        <Flag show={giving.unconfirmed} need={NEED} />
      </GivePick>
    </section>
  );
}
