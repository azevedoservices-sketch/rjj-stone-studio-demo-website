import { expect, type Page } from "@playwright/test";

export const PAGES = ["/pt", "/pt/primeira-visita"];
export const PREVIEW_PAGES = [...PAGES, "/pt/primeira-visita/ja-cheguei"];

export async function openPreview(page: Page) {
  await page.goto("/preview?chave=e2e-only-secret");
  await expect(page.getByLabel("Private preview")).toBeVisible();
}
export async function scrollToShare(page: Page, share: number) {
  await page.evaluate((s) => scrollTo({ top: s * innerHeight, behavior: "instant" }), share);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}
