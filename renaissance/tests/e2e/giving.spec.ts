// From "Ofertar" to the PDF, in a real browser, with a stand-in for Stripe that signs its notices.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { totp } from "../../src/cms/crypto";
import { giftKey, giftMark } from "../../src/cms/gifts";

test.describe.configure({ mode: "serial" });
process.env.DATA_KEY = "e2e-only-data-key-0123456789-012345";
const fill = async (page: Page, email: string) => { await page.getByLabel("Nome completo").fill("Ana de Souza Lima"); await page.getByLabel("E-mail").fill(email); };
const go = (page: Page) => page.getByRole("button", { name: "Ir para o pagamento" }).click();
const clean = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target)}`)).toEqual([]);

test("the page is announced, and says what is missing where it is missing", async ({ page, request }) => {
  await page.goto("/pt");
  await page.locator(".bar").getByRole("link", { name: "Ofertar" }).click();
  await expect(page).toHaveURL("/pt/ofertar");
  expect(await (await request.get("/sitemap.xml")).text()).toMatch(/\/pt\/ofertar<\/loc>/);
  await expect(page.getByText("zelle@example.com")).toBeVisible();
  await expect(page.getByText("Lá, toque em Apple Pay.")).toBeVisible();
  await go(page);
  await expect(page.getByLabel("Outro valor")).toBeFocused();
  await expect(page.getByText("Escreva um valor, como 50")).toBeVisible();
  await expect(page.getByText("Preencha este campo.")).toHaveCount(2);
  await page.getByLabel("Outro valor").fill("0,50");
  await fill(page, "ana@");
  await go(page);
  await expect(page.getByText("O valor mínimo é US$")).toBeVisible();
  await expect(page.getByText("Escreva um telefone ou e-mail válido.")).toBeVisible();
  await clean(page);
});

test("one gift: pay, see the receipt, open the PDF; reloading does not repeat it", async ({ page, request }) => {
  await page.goto("/pt/ofertar");
  await page.getByRole("radio", { name: "Oferta" }).check();
  await page.getByRole("button", { name: "$50" }).click();
  await fill(page, "uma@example.com");
  await go(page);
  await expect(page).toHaveTitle("Stripe");
  await expect(page.getByRole("heading")).toHaveText("5000");
  await page.goBack();
  await expect(page.getByRole("button", { name: "Ir para o pagamento" })).toBeEnabled();
  await page.goForward();
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Obrigado, Ana.");
  const paper = page.locator(".paper");
  for (const text of ["Igreja de Teste Inc", "EIN 12-3456789", "Ana de Souza Lima", "Oferta", "US$\u00a050,00", "Confirmada"]) await expect(paper).toContainText(text);
  const number = await paper.locator("dd").first().textContent();
  await page.reload();
  await expect(paper.locator("dd").first()).toHaveText(number!);
  expect(await page.locator('meta[name="robots"]').first().getAttribute("content")).toContain("noindex");
  await clean(page);
  const pdf = await request.get((await page.getByRole("link", { name: "Baixar o recibo em PDF" }).getAttribute("href"))!);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect(pdf.headers()["cache-control"]).toContain("no-store");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("every month with the fee: the total is right, and the donor can manage it", async ({ page, request }) => {
  await page.goto("/pt/ofertar");
  await page.getByRole("button", { name: "$100" }).click();
  await page.getByRole("radio", { name: "Todo mês" }).check();
  await page.getByRole("checkbox").check();
  await fill(page, "mes@example.com");
  await go(page);
  await expect(page).toHaveTitle("Stripe");
  await expect(page.getByRole("heading")).toHaveText("10330");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.locator(".paper")).toContainText("US$\u00a0103,30");
  const key = giftKey(giftMark("mes@example.com"));
  await page.goto(`/pt/ofertar/meus-recibos?chave=${key}`);
  await expect(page.locator(".mine-repeat")).toContainText("todo mês");
  await clean(page);
  const year = await request.get((await page.getByRole("link", { name: /^Extrato de/ }).getAttribute("href"))!);
  expect((await year.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await page.getByRole("button", { name: "Mudar ou cancelar" }).click();
  await expect(page).toHaveTitle("Portal");
});

test("the direct link: from the button or from a message, straight to the payment and to the receipt", async ({ page, request }) => {
  await page.goto("/pt/ofertar");
  const direct = page.getByRole("button", { name: "Pagar sem preencher nada" });
  await direct.click();
  await expect(page.getByLabel("Outro valor")).toBeFocused();
  await page.getByRole("button", { name: "$100" }).click();
  await page.getByRole("radio", { name: "Todo mês" }).check();
  await page.getByRole("checkbox").check();
  await direct.click();
  await expect(page).toHaveTitle("Stripe");
  await expect(page.getByRole("heading")).toHaveText("10330");
  await page.goto("/pagar/50?destino=oferta");
  await expect(page.getByRole("heading")).toHaveText("5000");
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Obrigado, Carla.");
  await expect(page.locator(".paper")).toContainText("Carla Pagadora");
  // Wrong links go to the giving page. Links opened ahead of time never start a payment.
  const to = async (path: string, headers = {}) => (await request.get(path, { maxRedirects: 0, headers })).headers().location;
  expect(await to("/pagar/abc")).toBe("/pt/ofertar");
  expect(await to("/pagar/50?destino=outro")).toBe("/pt/ofertar?valor=50");
  expect(await to("/pagar/99999")).toBe("/pt/ofertar?valor=99999");
  expect(await to("/pagar/50", { "sec-purpose": "prefetch;prerender" })).toBe("/pt/ofertar?valor=50");
});

test("a broken link or an unknown payment explains itself", async ({ page, request }) => {
  await page.goto("/pt/ofertar/meus-recibos?chave=abc");
  await expect(page.getByText("Este link venceu")).toBeVisible();
  await page.goto("/pt/ofertar/recibo?sessao=cs_test_inventado123");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Não encontramos este pagamento.");
  expect((await request.get(`/recibo/${"a".repeat(64)}`)).status()).toBe(404);
  expect((await request.get("/recibo/anual?ano=2026&chave=abc")).status()).toBe(404);
});

test("another website cannot open payments, and a changed price is refused", async ({ request, baseURL }) => {
  const data = { key: crypto.randomUUID(), fund: "dizimo", amount: 5000, rhythm: "once", name: "A", email: "a@b.co" };
  expect((await request.post("/enviar/oferta", { data, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  for (const x of [{ amount: 1 }, { amount: -5000 }, { amount: "5000" }, { fund: "outro" }]) expect((await request.post("/enviar/oferta", { data: { ...data, ...x }, headers: { origin: baseURL! } })).status()).toBe(422);
  expect((await request.post("/stripe/aviso", { data: "{}" })).status()).toBe(400);
  expect((await request.post("/enviar/gerenciar", { data: { chave: "x", gift: 1 }, headers: { origin: baseURL! } })).status()).toBe(403);
});

test("the treasurer signs in, sees the totals, and gives a receipt for cash", async ({ page }) => {
  await page.goto("/admin");
  await page.locator("input[name=email]").fill("tesouraria@example.com");
  await page.locator("input[name=password]").fill("uma-senha-longa-1");
  await page.locator("button[type=submit]").click();
  await page.getByRole("button", { name: "Cadastrar meu celular" }).click();
  await page.getByLabel("Código de seis números").fill(totp((await page.locator("code").first().textContent())!, Math.floor(Date.now() / 30_000)));
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ofertas", exact: true }).first()).toBeVisible();
  await expect(page.getByText("US$\u00a0203,30").first()).toBeVisible();
  await expect(page.getByText("modo de teste")).toBeVisible();
  await page.getByRole("link", { name: "Registrar Zelle, cheque ou dinheiro" }).click();
  await page.locator("input[name=nome]").fill("José da Silva");
  await page.locator("input[name=valor]").fill("80");
  await page.locator("#field-fundo .rs__control").click();
  await page.locator(".rs__option", { hasText: "Dízimo" }).click();
  await page.locator("#action-save").click();
  const link = page.getByRole("link", { name: "Abrir o recibo em PDF" });
  await expect(link).toBeVisible();
  expect((await (await page.request.get((await link.getAttribute("href"))!)).body()).subarray(0, 5).toString()).toBe("%PDF-");
  await page.goto("/admin");
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
  await expect(page.getByText("US$\u00a0283,30").first()).toBeVisible();
});
