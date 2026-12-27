"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/pt";
import { checkConnect, checkPrayer, cleanConnect, cleanPrayer, INTERESTS, LIMITS, WAYS, type ConnectInput, type PrayerInput, type Problems } from "@/lib/submissions";

type T = Dictionary;
type Status = "idle" | "sending" | "done" | "network" | "server" | "tooMany" | "closed";

/** Keeps one key per attempt, so sending again after a lost connection never saves twice. */
function useSend(path: string, lang: string) {
  const [status, setStatus] = useState<Status>("idle");
  const key = useRef("");
  const opened = useRef(0);
  useEffect(() => { opened.current = Date.now(); key.current = crypto.randomUUID(); }, []);
  async function send(data: object, trap: string) {
    if (status === "sending") return;
    setStatus("sending");
    try {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, lang, key: key.current, site: trap, seconds: Math.round((Date.now() - opened.current) / 1000) }) });
      const saved = res.ok && ((await res.json()) as { saved?: boolean }).saved === true;
      setStatus(saved ? "done" : res.status === 429 ? "tooMany" : res.status === 503 ? "closed" : "server");
    } catch {
      setStatus("network");
    }
  }
  return { status, send };
}

export function Field({ label, error, area, ...rest }: { label: string; error?: string; area?: boolean } & React.InputHTMLAttributes<HTMLInputElement> & { rows?: number }) {
  const id = useId();
  const props = { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-e` : undefined };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {area ? <textarea {...props} {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input {...props} {...rest} />}
      {error ? <p className="field-error" id={`${id}-e`}>{error}</p> : null}
    </div>
  );
}
function Check({ label, error, type = "checkbox", ...rest }: { label: React.ReactNode; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <>
      <label className="choice"><input type={type} aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined} {...rest} /><span>{label}</span></label>
      {error ? <p className="field-error" id={id}>{error}</p> : null}
    </>
  );
}
/** Hidden from people and from screen readers. Only automated senders fill it. */
const Trap = ({ on }: { on: (v: string) => void }) => <div className="trap" aria-hidden="true"><label>Site<input tabIndex={-1} autoComplete="off" onChange={(e) => on(e.target.value)} /></label></div>;

function Age({ t, onAdult }: { t: T; onAdult: () => void }) {
  const [minor, setMinor] = useState(false);
  if (minor) return <p className="form-message" role="status">{t.form.minorText}</p>;
  return (
    <div className="form-age">
      <p>{t.form.adultAsk}</p>
      <div><button type="button" className="btn" onClick={onAdult}>{t.form.adult}</button><button type="button" className="btn btn-line" onClick={() => setMinor(true)}>{t.form.minor}</button></div>
    </div>
  );
}
function Outcome({ status, t }: { status: Status; t: T }) {
  const text = status === "network" ? t.form.network : status === "server" ? t.form.server : status === "tooMany" ? t.form.tooMany : status === "closed" ? t.form.closed : "";
  return <p role="alert" className="form-alert">{text}</p>;
}
function Done({ title, text }: { title: string; text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return <div className="form-done" ref={ref} tabIndex={-1} role="status"><h2>{title}</h2><p>{text}</p></div>;
}
/** What is being corrected stops being shown as wrong. */
const without = <P extends object>(bad: P, changed: object) => Object.fromEntries(Object.entries(bad).filter(([k]) => !(k in changed))) as P;
const focusFirstError = (form: HTMLElement | null) => requestAnimationFrame(() => form?.querySelector<HTMLElement>("[aria-invalid]")?.focus());

export function PrayerForm({ t, works, lang }: { t: T; works: boolean; lang: string }) {
  const [adult, setAdult] = useState(false);
  const [v, setV] = useState<PrayerInput>({ adult: true, text: "", reply: false, name: "", contact: "" });
  const [bad, setBad] = useState<Problems<PrayerInput>>({});
  const trap = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const { status, send } = useSend("/enviar/oracao", lang);
  if (status === "done") return <Done title={t.prayer.done} text={t.prayer.doneText} />;
  if (!adult) return <Age t={t} onAdult={() => setAdult(true)} />;
  const set = (x: Partial<PrayerInput>) => { setV((o) => ({ ...o, ...x })); setBad((o) => without(o, x)); };
  const err = (k: keyof PrayerInput) => bad[k] && t.form[bad[k]];
  return (
    <form ref={form} className="form" noValidate onSubmit={(e) => {
      e.preventDefault();
      const clean = cleanPrayer(v), p = checkPrayer(clean); setBad(p);
      if (Object.keys(p).length) return focusFirstError(form.current);
      void send(clean, trap.current);
    }}>
      <Field area rows={7} label={t.prayer.text} value={v.text} maxLength={LIMITS.text} error={err("text")} onChange={(e) => set({ text: e.target.value })} />
      <Check label={t.prayer.reply} checked={v.reply} onChange={(e) => set({ reply: e.target.checked })} />
      {v.reply ? (
        <>
          <Field label={t.prayer.name} value={v.name} autoComplete="name" error={err("name")} onChange={(e) => set({ name: e.target.value })} />
          <Field label={t.prayer.contact} value={v.contact} error={err("contact")} onChange={(e) => set({ contact: e.target.value })} />
        </>
      ) : null}
      <Trap on={(x) => { trap.current = x; }} />
      <Outcome status={status} t={t} />
      <button className="btn" disabled={!works || status === "sending"}>{status === "sending" ? t.form.sending : t.prayer.send}</button>
      {works ? null : <p className="form-closed">{t.form.closed}</p>}
    </form>
  );
}

export function ConnectForm({ t, works, lang, privacyHref }: { t: T; works: boolean; lang: string; privacyHref: string }) {
  const [adult, setAdult] = useState(false);
  const [step, setStep] = useState(1);
  const [v, setV] = useState<ConnectInput>({ adult: true, interests: [], name: "", way: "", contact: "", extra: "", sms: false, whatsapp: false, privacy: false });
  const [bad, setBad] = useState<Problems<ConnectInput>>({});
  const trap = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const { status, send } = useSend("/enviar/conexao", lang);
  if (status === "done") return <Done title={t.connect.done} text={t.connect.doneText} />;
  if (!adult) return <Age t={t} onAdult={() => setAdult(true)} />;
  const set = (x: Partial<ConnectInput>) => { setV((o) => ({ ...o, ...x })); setBad((o) => without(o, x)); };
  const err = (k: keyof ConnectInput) => bad[k] && t.form[bad[k]];
  const fields: Record<number, (keyof ConnectInput)[]> = { 1: ["interests"], 2: ["name", "way", "contact"], 3: ["extra", "privacy"] };
  const move = (to: number) => { setStep(to); requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("legend")?.focus()); };
  return (
    <form ref={form} className="form" noValidate onSubmit={(e) => {
      e.preventDefault();
      const clean = cleanConnect(v), all = checkConnect(clean);
      const p = Object.fromEntries(Object.entries(all).filter(([k]) => fields[step].includes(k as keyof ConnectInput)));
      setBad(p);
      if (Object.keys(p).length) return focusFirstError(form.current);
      if (step < 3) return move(step + 1);
      void send(clean, trap.current);
    }}>
      <p className="form-step">{t.connect.step.replace("{n}", String(step))}</p>
      {step === 1 ? (
        <fieldset><legend tabIndex={-1}>{t.connect.what}</legend>
          {INTERESTS.map((i) => <Check key={i} label={t.connect.interests[i]} aria-invalid={bad.interests ? true : undefined} checked={v.interests.includes(i)} onChange={(e) => set({ interests: e.target.checked ? [...v.interests, i] : v.interests.filter((x) => x !== i) })} />)}
          {err("interests") ? <p className="field-error" role="alert">{err("interests")}</p> : null}
        </fieldset>
      ) : step === 2 ? (
        <fieldset><legend tabIndex={-1}>{t.connect.who}</legend>
          <Field label={t.connect.name} value={v.name} autoComplete="name" error={err("name")} onChange={(e) => set({ name: e.target.value })} />
          <div className="field" role="radiogroup" aria-label={t.connect.way}><p>{t.connect.way}</p>
            {WAYS.map((w) => <Check key={w} type="radio" name="way" label={t.connect.ways[w]} aria-invalid={bad.way ? true : undefined} checked={v.way === w} onChange={() => set({ way: w })} />)}
            {err("way") ? <p className="field-error" role="alert">{err("way")}</p> : null}
          </div>
          <Field label={t.connect.contact} value={v.contact} type={v.way === "email" ? "email" : "tel"} autoComplete={v.way === "email" ? "email" : "tel"} error={err("contact")} onChange={(e) => set({ contact: e.target.value })} />
        </fieldset>
      ) : (
        <fieldset><legend tabIndex={-1}>{t.connect.extra}</legend>
          <Field area rows={4} label={t.connect.extra} value={v.extra} error={err("extra")} onChange={(e) => set({ extra: e.target.value })} />
          {v.way === "telefone" ? (
            <>
              <Check label={t.connect.sms} checked={v.sms} onChange={(e) => set({ sms: e.target.checked })} />
              <Check label={t.connect.whatsapp} checked={v.whatsapp} onChange={(e) => set({ whatsapp: e.target.checked })} />
            </>
          ) : null}
          <Check label={t.connect.privacy} error={err("privacy")} checked={v.privacy} onChange={(e) => set({ privacy: e.target.checked })} />
          <p><a className="btn-text" href={privacyHref} target="_blank">{t.nav.privacy}</a></p>
        </fieldset>
      )}
      <Trap on={(x) => { trap.current = x; }} />
      <Outcome status={status} t={t} />
      <div className="form-buttons">
        <button className="btn" disabled={(step === 3 && !works) || status === "sending"}>{step < 3 ? t.connect.next : status === "sending" ? t.form.sending : t.connect.send}</button>
        {step > 1 ? <button type="button" className="btn-text" onClick={() => move(step - 1)}>{t.connect.back}</button> : null}
      </div>
      {step === 3 && !works ? <p className="form-closed">{t.form.closed}</p> : null}
    </form>
  );
}
