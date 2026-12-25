"use client";
import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/pt";
import { find, type Found } from "@/lib/find";

/** Search that answers while you type. Everything it knows is already in the page, so it needs no connection. */
export function Find({ items, t, close }: { items: Found[]; t: Dictionary["find"]; close: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [on, setOn] = useState(0);
  const found = find(items, typed);
  const open = () => { setTyped(""); setOn(0); dialog.current?.showModal(); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const writing = (e.target as Element).closest?.("input, textarea, select, [contenteditable]");
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !writing)) { if (document.querySelector("dialog[open]")) return; e.preventDefault(); open(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (found.length) setOn((n) => (n + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length); }
    if (e.key === "Enter" && found[on]) { e.preventDefault(); dialog.current?.querySelectorAll<HTMLAnchorElement>("li a")[on]?.click(); }
  };
  return (
    <>
      <button type="button" className="menu-button find-button" aria-label={t.open} aria-haspopup="dialog" onClick={open}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg></button>
      <dialog ref={dialog} className="find" aria-label={t.open} onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) dialog.current?.close(); }}>
        <div className="find-top">
          <input type="search" autoFocus autoComplete="off" spellCheck={false} maxLength={60} aria-label={t.open} placeholder={t.hint} value={typed} onChange={(e) => { setTyped(e.target.value); setOn(0); }} onKeyDown={keys} />
          <button type="button" onClick={() => dialog.current?.close()}>{close}</button>
        </div>
        <p className="sr" role="status">{typed ? t.count.replace("{n}", String(found.length)) : ""}</p>
        {found.length ? <ul>{found.map((f, i) => <li key={f.to + f.label} data-on={i === on || undefined}><a href={f.to}>{f.label}{f.hint ? <small>{f.hint}</small> : null}</a></li>)}</ul> : <p className="find-none">{t.none}</p>}
      </dialog>
    </>
  );
}
