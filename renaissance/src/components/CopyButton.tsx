"use client";
import { useState } from "react";

export function CopyButton({ text, labels }: { text: string; labels: { copy: string; copied: string; failed: string } }) {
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
      <button type="button" onClick={copy}>{labels.copy}</button>
      <span role="status" className="copy-status">
        {state === "done" ? labels.copied : state === "failed" ? labels.failed.replace("{address}", text) : ""}
      </span>
    </>
  );
}
