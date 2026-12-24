"use client";
import { useRef } from "react";

/** A native dialog: focus is trapped, Escape closes it, and focus returns to the button. */
export function Menu({ label, close, children }: { label: string; close: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="menu-button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>{label}</button>
      {/* Clicking a link, or the area outside the panel, closes the menu. */}
      <dialog ref={dialog} className="menu" aria-label={label} onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) dialog.current?.close(); }}>
        <div className="menu-panel">
          <button type="button" className="menu-button menu-close" onClick={() => dialog.current?.close()}>{close}</button>
          {children}
        </div>
      </dialog>
    </>
  );
}
