"use client";
import { useEffect } from "react";

/**
 * The page is complete without this file. It only ties the eclipse, the words
 * and the photos to scrolling, after the page is already usable.
 */
export function HomeMotion() {
  useEffect(() => {
    if (!("motion" in document.documentElement.dataset)) return;
    let dead = false;
    let cleanup = () => {};
    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom bottom", scrub: 0.4 },
        });
        tl.to(".hero-moon", { xPercent: 108, yPercent: -96, duration: 0.56, ease: "power1.in" }, 0)
          .to(".hero-corona", { opacity: 0, duration: 0.3 }, 0.1)
          .to(".hero-moon", { opacity: 0, duration: 0.05 }, 0.51)
          .to(".hero-copy", { yPercent: -18, autoAlpha: 0, duration: 0.3 }, 0.16)
          .to(".hero-scrim", { opacity: 0, duration: 0.3 }, 0.3)
          .to(".hero-pastor", { filter: "brightness(1.35) saturate(0.95)", duration: 0.4 }, 0.15)
          .to(".hero-sun", { scale: () => (2.4 * Math.hypot(innerWidth, innerHeight)) / document.querySelector<HTMLElement>(".hero-sun")!.offsetWidth, duration: 0.55, ease: "power2.in" }, 0.35)
          .to(".hero-pastor", { opacity: 0, scale: 1.05, duration: 0.22 }, 0.66)
          .to(".hero-day", { opacity: 1, duration: 0.25 }, 0.75);

        // Three sentences, one at a time, each with the whole screen.
        const lines = gsap.utils.toArray<HTMLElement>(".belong p");
        const words = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".belong", start: "top top", end: "bottom bottom", scrub: 0.4 } });
        lines.forEach((line, i) => {
          if (i > 0) words.fromTo(line, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.5 }, i);
          if (i < lines.length - 1) words.to(line, { autoAlpha: 0, y: -50, duration: 0.4 }, i + 0.55);
        });
        words.to({}, { duration: 0.6 });

        // The two suns of Sunday rise and set a little as they pass.
        gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el) => {
          gsap.fromTo(el, { yPercent: Number(el.dataset.drift) }, { yPercent: -Number(el.dataset.drift), ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
        });
      });
      // A little depth under the pointer, on devices that have one.
      const fine = matchMedia("(pointer: fine)").matches;
      const x = gsap.quickTo(".hero-sky", "x", { duration: 0.9, ease: "power3" });
      const y = gsap.quickTo(".hero-sky", "y", { duration: 0.9, ease: "power3" });
      const px = gsap.quickTo(".hero-figure", "x", { duration: 0.9, ease: "power3" });
      const move = (e: PointerEvent) => {
        if (scrollY > innerHeight) return;
        const dx = e.clientX / innerWidth - 0.5, dy = e.clientY / innerHeight - 0.5;
        x(dx * -22); y(dy * -14); px(dx * 10);
      };
      if (fine) addEventListener("pointermove", move, { passive: true });
      cleanup = () => { removeEventListener("pointermove", move); ctx.revert(); };
    };
    // Load on the first sign of interest, or when the browser is idle.
    const once = () => { off(); void start(); };
    const events = ["scroll", "pointermove", "touchstart", "keydown"] as const;
    const off = () => { events.forEach((e) => removeEventListener(e, once)); clearTimeout(t); };
    events.forEach((e) => addEventListener(e, once, { passive: true, once: true }));
    const t = setTimeout(once, 3500);
    return () => { dead = true; off(); cleanup(); };
  }, []);
  return null;
}
