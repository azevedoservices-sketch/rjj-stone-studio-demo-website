"use client";
import { useEffect, useRef } from "react";
import { drawWall, type Order } from "@/lib/wall";
import { wallThread } from "@/lib/wall-thread";

const LIGHT = 5; // One light of the wall, in CSS pixels. The same as the grid in stage.css.

/** Starts after the page is ready, in a background thread where the browser allows it, and rests when it is out of sight. */
export function LiveWall() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const wall = ref.current!.parentElement!, section = wall.parentElement!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let canvas: HTMLCanvasElement | null = null, thread: Worker | null = null, give: ((o: Order) => void) | null = null, seen = false, gone = false, y = 0, quiet = 0;
    const drawn = () => { if (!gone) wall.dataset.live = "on"; };
    const size = () => give?.({ to: "size", w: Math.max(1, Math.round(wall.clientWidth / LIGHT)), h: Math.max(1, Math.round(wall.clientHeight / LIGHT)) });
    const run = () => { const on = seen && !document.hidden; give?.({ to: "run", on }); if (wall.dataset.live) wall.dataset.live = on ? "on" : "rest"; };
    const start = () => {
      canvas = document.createElement("canvas");
      try {
        thread = "transferControlToOffscreen" in canvas ? wallThread() : null;
        if (thread) {
          const t = thread, off = canvas.transferControlToOffscreen();
          t.onmessage = drawn;
          t.postMessage({ to: "start", canvas: off }, [off]);
          give = (o) => t.postMessage(o);
        }
      } catch { thread?.terminate(); thread = null; canvas = document.createElement("canvas"); }
      // Without a thread, the page draws it, and lets it rest while someone scrolls.
      give ??= drawWall(canvas, drawn, () => { const now = performance.now(); if (scrollY !== y) { y = scrollY; quiet = now + 140; } return now < quiet; });
      if (!give) return;
      canvas.addEventListener("webglcontextlost", () => { delete wall.dataset.live; });
      wall.append(canvas);
      size();
    };
    const place = (e: { clientX: number; clientY: number }) => { const b = wall.getBoundingClientRect(); return { x: (e.clientX - b.left) / LIGHT, y: (b.bottom - e.clientY) / LIGHT }; };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") give?.({ to: "aim", near: true, ...place(e) }); };
    const leave = () => give?.({ to: "aim", near: false, x: 0, y: 0 });
    const press = (e: PointerEvent) => give?.({ to: "wave", ...place(e) });

    const wave = (e: Event) => { const d = (e as CustomEvent<{ clientX: number; clientY: number }>).detail; give?.({ to: "wave", ...place(d) }); };

    // The opening wall stays pinned while the next section covers it, so a mark that does scroll says when it is out of sight.
    const mark = wall.closest(".opening")?.querySelector("[data-wall-mark]") ?? wall;
    const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !canvas) start(); run(); });
    const grow = new ResizeObserver(size);
    const begin = () => { if (!gone) { eye.observe(mark); grow.observe(wall); } };
    const idle = () => { if ("requestIdleCallback" in window) requestIdleCallback(begin, { timeout: 2500 }); else setTimeout(begin, 600); };
    if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
    section.addEventListener("pointermove", move);
    section.addEventListener("pointerleave", leave);
    section.addEventListener("pointerdown", press);
    section.addEventListener("wall-wave", wave);
    document.addEventListener("visibilitychange", run);
    return () => {
      gone = true;
      eye.disconnect(); grow.disconnect();
      if (thread) thread.terminate(); else give?.({ to: "stop" });
      canvas?.remove();
      delete wall.dataset.live;
      removeEventListener("load", idle); document.removeEventListener("visibilitychange", run);
      section.removeEventListener("pointermove", move); section.removeEventListener("pointerleave", leave); section.removeEventListener("pointerdown", press); section.removeEventListener("wall-wave", wave);
    };
  }, []);
  return <span ref={ref} hidden />;
}
