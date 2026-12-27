// Problems found by using the site the way people do.
import { expect, test, type Page } from "@playwright/test";

const openPrayer = async (page: Page) => { await page.goto("/pt/oracao"); await page.getByRole("button", { name: /18/ }).first().click(); };
const ready = async (page: Page) => { await page.goto("/pt/ofertar"); await page.waitForTimeout(400); };

test("after the back button, the page knows everything it shows", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "$100" }).click();
  await page.getByRole("radio", { name: "Todo mês" }).check();
  await page.getByLabel("Nome completo").fill("Ana Lima");
  await page.getByLabel("E-mail").fill("volta@example.com");
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page).toHaveTitle("Stripe");
  await page.goBack();
  await page.waitForTimeout(800);
  const seen = () => page.evaluate(() => ({ rhythm: document.querySelector("[name=rhythm]:checked")!.parentElement!.textContent, ticket: document.querySelector(".paper dl")!.textContent }));
  const { rhythm, ticket } = await seen();
  expect(ticket).toContain(rhythm);
  // And the page still works.
  await page.getByRole("button", { name: "$50" }).click();
  await page.getByLabel("Nome completo").fill("Ana Lima");
  await page.getByLabel("E-mail").fill("volta@example.com");
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page).toHaveTitle("Stripe");
  await expect(page.getByRole("heading")).toHaveText("5000");
});
test("an error leaves as soon as it is corrected", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page.getByText("Escreva um valor, como 50")).toBeVisible();
  await page.getByRole("button", { name: "$100" }).click();
  await expect(page.getByText("Escreva um valor, como 50")).toHaveCount(0);
  await expect(page.getByText("Preencha este campo.")).toHaveCount(2);
});
test("prayer: a space added by the phone keyboard is not a wrong email", async ({ page }) => {
  await openPrayer(page);
  await page.locator("textarea").fill("Ore por mim");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Telefone ou e-mail").fill("ana@example.com ");
  await page.waitForTimeout(2100);
  await page.locator(".form .btn").click();
  await expect(page.locator(".form-done")).toBeVisible();
});
test("prayer: only spaces is an empty field, not a problem with the site", async ({ page }) => {
  await openPrayer(page);
  await page.locator("textarea").fill("   ");
  await page.locator(".form .btn").click();
  await expect(page.getByText("Preencha este campo.")).toBeVisible();
});
test("prayer: a name that is no longer on the screen is not sent", async ({ page }) => {
  await openPrayer(page);
  await page.locator("textarea").fill("Ore por mim");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Seu nome (opcional)").fill("Nome Escondido");
  await page.getByRole("checkbox").uncheck();
  await page.waitForTimeout(2100);
  const sent = page.waitForRequest("**/enviar/oracao");
  await page.locator(".form .btn").click();
  expect((await sent).postData()).not.toContain("Nome Escondido");
});
test("a clock that runs ahead does not reload the page forever", async ({ page }) => {
  let loads = 0;
  page.on("load", () => { loads++; });
  await page.addInitScript(() => { const now = Date.now.bind(Date); Date.now = () => now() + 30 * 86_400_000; });
  await page.goto("/pt");
  await page.waitForTimeout(1500);
  expect(loads).toBe(1);
});
test("a page without an address of its own is refused, not an error", async ({ request }) => {
  expect((await request.post("/enviar/oracao", { headers: { origin: "null", "content-type": "application/json" }, data: "{}" })).status()).toBe(403);
});
