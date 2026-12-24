"use client";
import { useEffect, useRef, useState } from "react";
import type { Site } from "@/lib/facts";
import { Flag } from "./Flag";

type Props = { steps: Site["journey"]; preview: boolean; labels: { next: string; prev: string; step: string; title: string } };

/**
 * One morning, step by step. It is a normal scrolling row, so it works by
 * swiping, by keyboard and without JavaScript. The sun follows the scroll.
 */
export function Journey({ steps, preview, labels }: Props) {
  const track = useRef<HTMLOListElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const last = steps.length - 1;

  useEffect(() => {
    const el = track.current!;
    let frame = 0;
    const read = () => {
      frame = 0;
      const p = el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth);
      root.current!.style.setProperty("--p", String(p));
      setAt(Math.round(p * last));
    };
    const on = () => { frame ||= requestAnimationFrame(read); };
    el.addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { el.removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(frame); };
  }, [last]);

  const go = (i: number) => {
    const el = track.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: (i / last) * (el.scrollWidth - el.clientWidth), behavior: still ? "instant" : "smooth" });
  };

  return (
    <div className="journey-stage" ref={root}>
      <div className="journey-sky" aria-hidden="true"><i className="journey-arc" /><i className="journey-sun" /></div>
      <ol className="journey-track" ref={track} tabIndex={0} aria-label={labels.title}>
        {steps.map((s, i) => (
          <li key={s.id} aria-current={i === at ? "step" : undefined}>
            <span className="journey-n" aria-hidden="true">{i + 1}</span>
            <h3>{s.title}</h3>
            {s.text ? <p>{s.text}</p> : null}
            {s.photo?.value ? <img src={s.photo.value.src} alt={s.photo.value.alt} width={s.photo.value.width} height={s.photo.value.height} loading="lazy" /> : null}
            <Flag show={preview && (s.unconfirmed || !s.photo?.value)} need={s.need} />
          </li>
        ))}
      </ol>
      <div className="journey-controls">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0}>{labels.prev}</button>
        <span role="status">{labels.step.replace("{n}", String(at + 1)).replace("{total}", String(steps.length))}</span>
        <button type="button" onClick={() => go(at + 1)} disabled={at === last}>{labels.next}</button>
      </div>
    </div>
  );
}
