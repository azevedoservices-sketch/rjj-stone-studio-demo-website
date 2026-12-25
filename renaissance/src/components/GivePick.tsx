"use client";
import { useState } from "react";
import type { Dictionary } from "@/i18n/pt";
import { money } from "@/lib/giving";
import type { Lang } from "@/lib/routes";
import { Dial } from "./Dial";
import { Digits } from "./Digits";
import { Paper, type PaperData } from "./Paper";

/** The invitation on the home page: choose here, and the giving page opens with the same amount. */
export function GivePick({ t, lang, to, mine, issuer, gift, children }: { t: Dictionary; lang: Lang; to: string; mine: string; issuer: { name: string; ein?: string }; gift: PaperData; children?: React.ReactNode }) {
  const [cents, setCents] = useState(gift.cents);
  return (
    <div className="wrap tease-grid">
      <div className="tease-pick">
        <h2 id="t-ofertar">{t.give.title}</h2>
        <div className="tease-digits"><Digits text={String(cents / 100)} /></div>
        <Dial cents={cents} lang={lang} label={t.give.amount} onPick={setCents} />
        <p className="actions"><a className="btn" href={cents ? `${to}?valor=${cents / 100}` : to}>{t.give.open}{cents ? <b>{money(cents, lang)}</b> : null}</a><a className="btn-text" href={mine}>{t.nav.mine}</a></p>
        {children}
      </div>
      <div className="tease-ticket" aria-hidden="true"><Paper t={t} lang={lang} title={t.receipt.draft} issuer={issuer} gift={{ ...gift, cents }} /></div>
    </div>
  );
}
