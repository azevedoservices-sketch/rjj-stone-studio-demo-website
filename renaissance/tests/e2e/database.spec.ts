// Real forms and the real admin, against PostgreSQL.
import { expect, test, type Page } from "@playwright/test";
import { totp } from "../../src/cms/crypto";

test.describe.configure({ mode: "serial" });
const PASSWORD = "uma-senha-longa-1";
const cookies: Record<string, Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>>> = {};
const as = (r: string, page: Page) => page.context().addCookies(cookies[r]);

test("forms are open and announced only because the church opened them", async ({ page, request }) => {
  await page.goto("/pt");
  await expect(page.getByRole("heading", { name: "Podemos orar por você?" })).toBeAttached();
  const map = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/pt</loc>", "/pt/oracao", "/pt/conectar", "/pt/mensagens/movidos-por-fe"]) expect(map).toContain(p);
  expect(map).not.toMatch(/\/en|ja-cheguei|cafe-de-pastores/);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
});

test("prayer: an age question, a lost connection that keeps the words, then one saved record", async ({ page }) => {
  await page.goto("/pt/oracao");
  await page.getByRole("button", { name: "Tenho 18 anos ou mais" }).click();
  await page.waitForTimeout(2100);
  const send = page.getByRole("button", { name: /Enviar/ });
  await send.click();
  await expect(page.locator("textarea")).toBeFocused();
  await expect(page.getByText("Preencha este campo.")).toBeVisible();
  await page.locator("textarea").fill("Ore pela minha família, por favor.");
  await page.context().setOffline(true);
  await send.click();
  await expect(page.locator(".form-alert")).toContainText("Não conseguimos enviar");
  await expect(page.locator("textarea")).toHaveValue("Ore pela minha família, por favor.");
  await page.context().setOffline(false);
  await send.click();
  await expect(page.locator(".form-done")).toBeFocused();
});

test("minors are not asked for anything", async ({ page }) => {
  await page.goto("/pt/oracao");
  await page.getByRole("button", { name: "Tenho menos de 18 anos" }).click();
  await expect(page.getByText("não recebemos dados de menores")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
});

test("connection card: three short steps, errors where they happen", async ({ page }) => {
  await page.goto("/pt/conectar");
  await page.getByRole("button", { name: "Tenho 18 anos ou mais" }).click();
  await page.waitForTimeout(2100);
  const next = page.locator(".form-buttons .btn");
  await next.click();
  await expect(page.getByText("Escolha pelo menos uma opção.")).toBeVisible();
  await page.getByRole("checkbox").first().check();
  await next.click();
  await page.locator("input[autocomplete=name]").fill("Ana Teste");
  await page.getByRole("radio").first().check();
  await page.locator("input[type=tel]").fill("123");
  await next.click();
  await expect(page.getByText("Escreva um telefone ou e-mail válido.")).toBeVisible();
  await page.locator("input[type=tel]").fill("(508) 555-0100");
  await next.click();
  await expect(page.getByRole("checkbox")).toHaveCount(3);
  for (const c of await page.getByRole("checkbox").all()) await expect(c).not.toBeChecked();
  await page.getByRole("checkbox").last().check();
  await next.click();
  await expect(page.locator(".form-done")).toBeVisible();
});

test("another website cannot post to the forms", async ({ request }) => {
  const data = { key: crypto.randomUUID(), seconds: 9, adult: true, text: "x" };
  expect((await request.post("/enviar/oracao", { data, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  expect((await request.post("/enviar/oracao", { data })).status()).toBe(403);
  expect((await request.post("/tarefas")).status()).toBe(404);
  expect((await request.post("/tarefas", { headers: { authorization: "Bearer e2e-cron" } })).ok()).toBe(true);
});

for (const role of ["owner", "pastoral"]) test(`${role}: signs in with password and phone code`, async ({ page }) => {
  await page.goto("/admin");
  await page.locator("input[name=email]").fill(`${role}@example.com`);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.getByRole("button", { name: "Cadastrar meu celular" }).click();
  const secret = (await page.locator("code").first().textContent())!;
  await page.getByLabel("Código de seis números").fill(totp(secret, Math.floor(Date.now() / 30_000)));
  await page.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Próximo culto" })).toBeVisible();
  cookies[role] = await page.context().cookies();
});

test("the pastor reads the prayer; the owner cannot reach it", async ({ page, browser, baseURL }) => {
  await as("pastoral", page);
  await page.goto("/admin/collections/oracoes/1");
  await expect(page.locator("textarea").first()).toHaveValue("Ore pela minha família, por favor.");
  const other = await browser.newPage();
  await other.context().addCookies(cookies.owner);
  await other.goto(`${baseURL}/admin`);
  await expect(other.getByRole("heading", { name: "Próximo culto" })).toBeVisible();
  expect(await other.content()).not.toContain("collections/oracoes");
  expect((await other.request.get(`${baseURL}/api/oracoes/1`)).status()).toBe(403);
  await other.goto(`${baseURL}/admin/collections/oracoes/1`);
  expect(await other.content()).not.toContain("minha família");
  await other.close();
});

test("cancel one service in the admin: the public site says so at once, and undo restores it", async ({ page, request }) => {
  await as("owner", page);
  const site = async () => (await request.get("/pt/primeira-visita")).text();
  expect(await site()).not.toContain("não vai acontecer");
  await page.goto("/admin");
  await page.getByRole("button", { name: "Cancelar este culto" }).click();
  await page.getByRole("button", { name: "Sim, cancelar este culto" }).click();
  await expect(page.getByText(/^Cancelado: /)).toBeVisible();
  expect(await site()).toContain("não vai acontecer");
  await page.getByRole("button", { name: "Desfazer a mudança" }).click();
  await expect(page.getByText(/^Cancelado: /)).toHaveCount(0);
  expect(await site()).not.toContain("não vai acontecer");
});

test("staff open the private preview without the key, and see photos that wait for permission", async ({ page, request }) => {
  expect((await request.get("/preview")).status()).toBe(404);
  await as("owner", page);
  await page.goto("/preview");
  await page.goto("/pt/comunidade");
  await page.locator("img").evaluateAll((list) => list.forEach((i) => { (i as HTMLImageElement).loading = "eager"; }));
  await expect.poll(() => page.locator("img").evaluateAll((l) => l.filter((i) => !(i as HTMLImageElement).naturalWidth).length)).toBe(0);
});
