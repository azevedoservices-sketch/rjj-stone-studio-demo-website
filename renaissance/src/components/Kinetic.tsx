"use client";
import { useEffect, useRef } from "react";

/** RECOMEÇOS answers the pointer: the nearest letters stretch upwards. A tap sends one wave through the word. */
export function Kinetic() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const hero = mark.current!.closest<HTMLElement>(".hero")!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = [...hero.querySelectorAll<SVGElement>(".letters svg")];
    let frame = 0, timers: ReturnType<typeof setTimeout>[] = [];
    const stretch = (x: number) => {
      const reach = innerWidth * 0.16;
      const places = letters.map((l) => l.getBoundingClientRect());
      letters.forEach((l, i) => { const p = places[i]; if (!p.width) return; const far = (p.left + p.width / 2 - x) / reach; l.style.scale = `1 ${(1 + 0.13 * Math.exp(-far * far)).toFixed(3)}`; });
    };
    const rest = () => { cancelAnimationFrame(frame); frame = 0; letters.forEach((l) => { l.style.scale = ""; }); };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") frame ||= requestAnimationFrame(() => { frame = 0; stretch(e.clientX); }); };
    const tap = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      timers.forEach(clearTimeout);
      timers = [0, 1, 2, 3, 4].map((i) => setTimeout(() => stretch(innerWidth * (i / 4)), i * 90));
      timers.push(setTimeout(rest, 520));
    };
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", rest);
    hero.addEventListener("pointerdown", tap);
    return () => { rest(); timers.forEach(clearTimeout); hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerleave", rest); hero.removeEventListener("pointerdown", tap); };
  }, []);
  return <span ref={mark} hidden />;
}
