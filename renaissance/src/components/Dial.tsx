"use client";
import { money, QUICK, STOPS } from "@/lib/giving";
import type { Lang } from "@/lib/routes";

/** Two ways to choose an amount: a ruler of lights to slide along, and the usual amounts to tap. */
export function Dial({ cents, lang, label, onPick }: { cents: number; lang: Lang; label: string; onPick: (cents: number) => void }) {
  const at = Math.max(0, STOPS.findLastIndex((s) => s <= cents));
  const pick = (c: number, el: Element, share: number) => {
    onPick(c);
    // The live wall answers, always with the same wave, whatever the amount.
    const b = el.getBoundingClientRect();
    el.dispatchEvent(new CustomEvent("wall-wave", { bubbles: true, detail: { clientX: b.left + b.width * share, clientY: b.top - 90 } }));
  };
  return (
    <>
      <div className="ruler">
        <div aria-hidden="true">{STOPS.map((s, i) => <i key={s} data-on={i <= at && cents > 0 ? "" : undefined} style={{ transform: `scaleY(${(0.34 + 0.66 * Math.exp(-(((i - at) / 2.2) ** 2))).toFixed(3)})` }} />)}</div>
        <input type="range" autoComplete="off" min={0} max={STOPS.length - 1} step={1} value={at} aria-label={label} aria-valuetext={money(cents, lang)} onChange={(e) => pick(STOPS[Number(e.target.value)], e.target, Number(e.target.value) / (STOPS.length - 1))} />
      </div>
      <div className="quick">{QUICK.map((c, i) => <button key={c} type="button" aria-pressed={cents === c} onClick={(e) => pick(c, e.currentTarget.parentElement!, (i + 0.5) / QUICK.length)}>${c / 100}</button>)}</div>
    </>
  );
}
