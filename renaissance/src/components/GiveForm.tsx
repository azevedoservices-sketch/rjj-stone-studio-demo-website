"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/pt";
import { fill } from "@/lib/format";
import { checkGift, feeFor, MAX, MIN, money, QUICK, RHYTHMS, toCents, type Fund, type GiftInput, type GiftProblems } from "@/lib/giving";
import type { Lang } from "@/lib/routes";
import { Field } from "./Forms";
import { Paper } from "./Paper";

type Props = { t: Dictionary; lang: Lang; funds: Fund[]; percent: number; fixed: number; works: boolean; today: string; issuer: { name: string; ein?: string }; children?: React.ReactNode };
type Status = "idle" | "sending" | "failed" | "tooMany" | "closed" | "network";

export function GiveForm({ t, lang, funds, percent, fixed, works, today, issuer, children }: Props) {
  const g = t.give, id = useId();
  const [v, setV] = useState({ fund: funds[0]?.id ?? "", typed: "", rhythm: "once" as GiftInput["rhythm"], fees: false, name: "", email: "" });
  const [bad, setBad] = useState<GiftProblems>({});
  const [status, setStatus] = useState<Status>("idle");
  const form = useRef<HTMLFormElement>(null), key = useRef(""), trap = useRef("");
  useEffect(() => {
    key.current = crypto.randomUUID();
    // Coming back from Stripe with the back button must not leave the button stuck.
    const back = (e: PageTransitionEvent) => { if (e.persisted) { key.current = crypto.randomUUID(); setStatus("idle"); } };
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);
  const set = (x: Partial<typeof v>) => { setV((o) => ({ ...o, ...x })); setStatus((s) => (s === "sending" ? s : "idle")); };
  const fund = funds.find((f) => f.id === v.fund);
  const buys = fund?.kind === "pagamento";
  const amount = fund?.price ?? toCents(v.typed) ?? 0;
  const fee = amount ? feeFor(amount, percent, fixed) : 0;
  const total = amount + (v.fees ? fee : 0);
  const say = (k: keyof GiftProblems) => {
    const p = bad[k];
    if (!p) return undefined;
    if (p === "low") return fill(g.low, { min: money(MIN, lang) });
    if (p === "high") return fill(g.high, { max: money(MAX, lang) });
    if (p === "choose") return g.choose;
    if (k === "amount") return g.amountBad;
    return p === "emailBad" ? t.form.contactBad : p === "tooLong" ? t.form.tooLong : t.form.required;
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (status === "sending" || !works) return;
    const gift: GiftInput = { fund: v.fund, amount, rhythm: buys ? "once" : v.rhythm, fees: v.fees, name: v.name.trim(), email: v.email.trim() };
    const p = checkGift(gift, funds);
    setBad(p);
    if (Object.keys(p).length) return void requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid], [data-bad]")?.focus());
    setStatus("sending");
    try {
      const res = await fetch("/enviar/oferta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...gift, lang, key: key.current, site: trap.current }) });
      const j = (await res.json().catch(() => ({}))) as { url?: string; problems?: GiftProblems };
      if (res.ok && j.url) return location.assign(j.url);
      if (j.problems) setBad(j.problems);
      setStatus(res.status === 429 ? "tooMany" : res.status === 503 ? "closed" : "failed");
    } catch { setStatus("network"); }
  }
  const note = { idle: "", sending: "", failed: g.failed, tooMany: t.form.tooMany, closed: g.closed, network: g.failed }[status];
  return (
    <form ref={form} className="give-form" noValidate onSubmit={submit}>
      <div className="give-fields">
        <fieldset><legend>{g.fund}</legend>
          <div className="picks">{funds.map((f) => <label key={f.id} className="pick"><input type="radio" name="fund" checked={v.fund === f.id} data-bad={bad.fund ? true : undefined} onChange={() => set({ fund: f.id })} /><span>{f.name}</span></label>)}</div>
          {bad.fund ? <p className="field-error">{say("fund")}</p> : null}
        </fieldset>
        <fieldset><legend>{fund?.price ? g.fixed : g.amount}</legend>
          {fund?.price ? <p className="give-price">{money(fund.price, lang)}</p> : (
            <>
              <div className="picks picks-money">{QUICK.map((c) => <button key={c} type="button" className="pick-money" aria-pressed={amount === c} onClick={() => set({ typed: String(c / 100) })}>${c / 100}</button>)}</div>
              <div className="field give-amount">
                <label htmlFor={`${id}a`}>{g.other}</label>
                <div><span aria-hidden="true">$</span><input id={`${id}a`} type="text" inputMode="decimal" autoComplete="off" maxLength={12} value={v.typed} aria-invalid={bad.amount ? true : undefined} aria-describedby={bad.amount ? `${id}ae` : undefined} onChange={(e) => set({ typed: e.target.value })} /></div>
                {bad.amount ? <p className="field-error" id={`${id}ae`}>{say("amount")}</p> : null}
              </div>
            </>
          )}
          {fee > 0 ? <label className="choice give-fee"><input type="checkbox" checked={v.fees} onChange={(e) => set({ fees: e.target.checked })} /><span>{fill(g.fees, { fee: money(fee, lang) })}<small>{g.feesWhy}</small></span></label> : null}
        </fieldset>
        {buys ? null : (
          <fieldset><legend>{g.rhythm}</legend>
            <div className="picks">{RHYTHMS.map((r) => <label key={r} className="pick"><input type="radio" name="rhythm" checked={v.rhythm === r} onChange={() => set({ rhythm: r })} /><span>{g.rhythms[r]}</span></label>)}</div>
            {v.rhythm === "once" ? null : <p className="give-note">{g.repeat}</p>}
          </fieldset>
        )}
        <fieldset className="give-who"><legend>{g.who}</legend>
          <Field label={g.name} value={v.name} autoComplete="name" maxLength={120} error={say("name")} onChange={(e) => set({ name: e.target.value })} />
          <Field label={g.email} value={v.email} type="email" inputMode="email" autoComplete="email" maxLength={160} error={say("email")} onChange={(e) => set({ email: e.target.value })} />
          <p className="give-note">{g.emailWhy}</p>
          <div className="trap" aria-hidden="true"><label>Site<input tabIndex={-1} autoComplete="off" onChange={(e) => { trap.current = e.target.value; }} /></label></div>
        </fieldset>
      </div>
      <div className="give-side">
        <Paper t={t} lang={lang} title={t.receipt.draft} issuer={issuer} gift={{ cents: total, refunded: 0, fund: fund?.name ?? "", kind: fund?.kind ?? "oferta", rhythm: buys ? "once" : v.rhythm, state: "paga", name: v.name, date: today }} />
        <p role="alert" className="form-alert">{note}</p>
        <button className="btn btn-gold give-pay" disabled={!works || status === "sending"}>{status === "sending" ? g.going : g.pay}</button>
        <p className="give-note">{works ? g.secure : g.closed}</p>
        {children}
      </div>
    </form>
  );
}

/** Asks for the link that opens someone's receipts. */
export function MineForm({ t, lang, works }: { t: Dictionary; lang: Lang; works: boolean }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status | "sent" | "bad">("idle");
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => { if (status === "sent") done.current?.focus(); }, [status]);
  if (status === "sent") return <div className="form-done" ref={done} tabIndex={-1} role="status"><h2>{t.mine.sent}</h2><p>{t.mine.sentText}</p></div>;
  return (
    <form className="form" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (!works || status === "sending") return;
      setStatus("sending");
      try {
        const r = await fetch("/enviar/meus-recibos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, lang }) });
        setStatus(r.ok ? "sent" : r.status === 422 ? "bad" : r.status === 429 ? "tooMany" : r.status === 503 ? "closed" : "failed");
      } catch { setStatus("network"); }
    }}>
      <Field label={t.give.email} type="email" inputMode="email" autoComplete="email" maxLength={160} value={email} error={status === "bad" ? t.form.contactBad : undefined} onChange={(e) => { setEmail(e.target.value); setStatus("idle"); }} />
      <p role="alert" className="form-alert">{status === "tooMany" ? t.form.tooMany : status === "closed" ? t.mine.off : status === "network" ? t.form.network : status === "failed" ? t.form.server : ""}</p>
      <button className="btn" disabled={!works || status === "sending"}>{status === "sending" ? t.form.sending : t.mine.send}</button>
      {works ? null : <p className="form-closed">{t.mine.off}</p>}
    </form>
  );
}

export function Manage({ t, lang, chave, gift }: { t: Dictionary; lang: Lang; chave: string; gift: number }) {
  const [status, setStatus] = useState<"idle" | "sending" | "failed">("idle");
  return (
    <>
      <button type="button" className="btn btn-line" disabled={status === "sending"} onClick={async () => {
        setStatus("sending");
        try {
          const r = await fetch("/enviar/gerenciar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chave, gift, lang }) });
          const j = (await r.json().catch(() => ({}))) as { url?: string };
          if (r.ok && j.url) return location.assign(j.url);
        } catch {}
        setStatus("failed");
      }}>{t.mine.manage}</button>
      <p role="alert" className="field-error">{status === "failed" ? t.mine.manageFailed : ""}</p>
    </>
  );
}
