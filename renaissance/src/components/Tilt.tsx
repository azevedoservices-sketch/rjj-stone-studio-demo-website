"use client";
import { useEffect, useRef } from "react";

/** The ticket leans towards the pointer or the finger, and its foil catches the light. Only while it is touched, and never when less motion is asked. */
export function Tilt({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      const { clientX, clientY } = e;
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        const b = el.getBoundingClientRect(), x = Math.min(1, Math.max(0, (clientX - b.left) / b.width)) - 0.5, y = Math.min(1, Math.max(0, (clientY - b.top) / b.height)) - 0.5;
        el.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
        el.style.setProperty("--foil", `${(x * 70).toFixed(1)}%`);
      });
    };
    const rest = () => { cancelAnimationFrame(frame); frame = 0; for (const p of ["--ry", "--rx", "--foil"]) el.style.removeProperty(p); };
    el.addEventListener("pointermove", move);
    for (const n of ["pointerleave", "pointercancel"]) el.addEventListener(n, rest);
    return () => { rest(); el.removeEventListener("pointermove", move); for (const n of ["pointerleave", "pointercancel"]) el.removeEventListener(n, rest); };
  }, []);
  return <div className="tilt" ref={ref}>{children}</div>;
}
