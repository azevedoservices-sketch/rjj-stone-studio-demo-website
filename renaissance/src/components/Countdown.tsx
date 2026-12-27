"use client";
import { useEffect, useState } from "react";

/** Whole days, hours and minutes until an instant. Works on instants, so clock changes cannot shift it. */
export function remaining(startsAt: string, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(startsAt) - now) / 60_000));
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}

type Props = { startsAt: string; now: number; units: string[]; className?: string };

/** The date and time are always written next to it, so screen readers skip the ticking numbers. */
export function Countdown({ startsAt, now, units, className = "" }: Props) {
  const [at, setAt] = useState(now);
  useEffect(() => {
    let timer: number;
    // The server says it has not started. If this clock disagrees from the beginning, it is wrong, and reloading would never end.
    if (Date.now() >= Date.parse(startsAt)) return;
    const tick = () => {
      setAt(Date.now());
      if (Date.now() >= Date.parse(startsAt)) return void location.reload();
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = window.setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [startsAt]);
  const r = remaining(startsAt, at);
  const parts = [r.days, r.hours, r.minutes];
  return (
    <span className={`countdown ${className}`} aria-hidden="true">
      {parts.map((n, i) => (i === 0 && n === 0 ? null : (
        <span key={units[i]}><b>{String(n).padStart(2, "0")}</b><small>{units[i]}</small></span>
      )))}
    </span>
  );
}
