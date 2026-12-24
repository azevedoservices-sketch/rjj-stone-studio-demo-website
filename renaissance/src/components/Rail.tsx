"use client";
import { useRef } from "react";

/** A row that scrolls by itself: finger, trackpad, keyboard, or the two buttons. */
export function Rail({ label, prev, next, children }: { label: string; prev: string; next: string; children: React.ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const go = (by: number) => {
    const el = row.current!;
    el.scrollBy({ left: by * (el.firstElementChild as HTMLElement).offsetWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return (
    <>
      <div className="rail-buttons wrap">
        <button type="button" aria-label={prev} onClick={() => go(-1)}>←</button>
        <button type="button" aria-label={next} onClick={() => go(1)}>→</button>
      </div>
      <ul className="rail" ref={row} tabIndex={0} aria-label={label}>{children}</ul>
    </>
  );
}
