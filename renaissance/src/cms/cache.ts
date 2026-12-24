import type { Church } from "@/lib/facts";

/** Shared through globalThis: the admin and the site may be bundled separately. */
const store = globalThis as unknown as { __church?: { at: number; value: Church } };
/** Short, so a second server never shows a cancelled service or a withdrawn photo for long. */
const FRESH_MS = 10_000;
export const readCache = () => (store.__church && Date.now() - store.__church.at < FRESH_MS ? store.__church.value : null);
export const writeCache = (value: Church) => { store.__church = { at: Date.now(), value }; };
export const clearCache = () => { delete store.__church; };
