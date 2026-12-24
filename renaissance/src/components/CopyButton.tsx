"use client";
import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <button type="button" onClick={copy}>Copiar endereço</button>
      <span role="status" className="copy-status">
        {state === "done" ? "Endereço copiado" : state === "failed" ? `Não deu para copiar. O endereço é ${text}` : ""}
      </span>
    </>
  );
}
