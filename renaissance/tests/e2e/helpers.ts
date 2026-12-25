import { expect, type Page } from "@playwright/test";

export const PUBLIC = ["/pt", "/pt/primeira-visita", "/pt/primeira-visita/ja-cheguei", "/pt/mensagens", "/pt/mensagens/movidos-por-fe", "/pt/comunidade", "/pt/contato", "/pt/nao-existe"];
export const PREVIEW = ["/pt", "/pt/primeira-visita", "/pt/primeira-visita/ja-cheguei", "/pt/mensagens", "/pt/ao-vivo", "/pt/comunidade", "/pt/eventos", "/pt/conectar", "/pt/oracao", "/pt/sobre", "/pt/privacidade", "/pt/ofertar", "/pt/ofertar/recibo", "/pt/ofertar/meus-recibos", "/en/give", "/es/ofrendar", "/en", "/en/visit", "/en/prayer", "/es", "/es/visita", "/es/conectar"];

export async function openPreview(page: Page) {
  await page.goto("/preview?chave=e2e-only-secret");
  await expect(page.getByLabel("Prévia privada")).toBeVisible();
}
export async function scrollToShare(page: Page, share: number) {
  await page.evaluate((s) => scrollTo({ top: s * innerHeight, behavior: "instant" }), share);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}
