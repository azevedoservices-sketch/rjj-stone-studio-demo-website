import { expect, test } from "@playwright/test";
import { openPreview } from "./helpers";

test("public pages reveal nothing unconfirmed, in the page or its data", async ({ page, request }) => {
  for (const path of ["/pt", "/pt/primeira-visita"]) {
    const html = await (await request.get(path)).text();
    expect(html).not.toMatch(/Boston Post|10h|18h|Needs confirmation|domingo-manha/);
    await page.goto(path);
    await expect(page.locator(".flag, .preview-bar")).toHaveCount(0);
  }
  expect((await request.get("/pt/primeira-visita/ja-cheguei")).status()).toBe(404);
  expect((await request.get("/pt/primeira-visita/calendario/domingo-manha-2027-01-03")).status()).toBe(404);
  await page.goto("/pt/primeira-visita");
  await expect(page.getByRole("link", { name: "Já cheguei" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ver horários no Instagram" })).toHaveAttribute("href", "https://www.instagram.com/renaissancechurchoficial");
});

test("preview needs the right key and can be left", async ({ page, request }) => {
  expect((await request.get("/preview")).status()).toBe(404);
  expect((await request.get("/preview?chave=wrong")).status()).toBe(404);
  await openPreview(page);
  await page.getByRole("link", { name: "Leave preview" }).click();
  await expect(page.locator(".preview-bar")).toHaveCount(0);
});

test("two interactions from the home page to directions", async ({ page }) => {
  await openPreview(page);
  await page.getByRole("link", { name: "Planeje sua visita" }).first().click();
  await expect(page).toHaveURL("/pt/primeira-visita");
  await expect(page.getByText("Needs confirmation").first()).toBeVisible();
  await page.getByRole("link", { name: "Como chegar" }).click();
  await expect(page.getByRole("link", { name: "Abrir no Waze" })).toBeInViewport();
});

test("directions, WhatsApp, calendar and copy carry the same gathering", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openPreview(page);
  await page.goto("/pt/primeira-visita");
  const address = "221 Boston Post Rd East, Marlborough, MA";
  for (const [app, host] of [["Google Maps", "www.google.com"], ["Apple Maps", "maps.apple.com"], ["Waze", "waze.com"]]) {
    const url = new URL((await page.getByRole("link", { name: `Abrir no ${app}` }).getAttribute("href"))!);
    expect(url.host).toBe(host);
    expect([...url.searchParams.values()]).toContain(address);
  }
  const text = new URL((await page.getByRole("link", { name: "Convidar pelo WhatsApp" }).getAttribute("href"))!).searchParams.get("text")!;
  expect(text).toContain(address);
  const invite = text.split("\n").at(-1)!;
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Salvar no calendário" }).click()]);
  expect(file.suggestedFilename()).toMatch(/^culto-\d{4}-\d\d-\d\d\.ics$/);
  await page.getByRole("button", { name: "Copiar endereço" }).click();
  await expect(page.getByRole("status")).toHaveText("Endereço copiado");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
  await page.goto(invite);
  await expect(page.getByText("Alguém convidou você para este culto.")).toBeVisible();
});

test("copy failure shows the address instead of pretending", async ({ page }) => {
  await openPreview(page);
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) } }));
  await page.goto("/pt/primeira-visita");
  await page.getByRole("button", { name: "Copiar endereço" }).click();
  await expect(page.getByRole("status")).toContainText("Não deu para copiar");
});

test("old, broken and hostile invitations explain themselves and offer the next gathering", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/primeira-visita?convite=domingo-manha-2026-01-04");
  await expect(page.getByText("já aconteceu")).toBeVisible();
  await expect(page.getByText("Próximo culto")).toBeVisible();
  for (const bad of ["nada", "<script>alert(1)</script>", "domingo-manha-2026-13-99", "a&convite=b"]) {
    await page.goto(`/pt/primeira-visita?convite=${bad.includes("&") ? bad : encodeURIComponent(bad)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sua primeira visita");
  }
});

test("planner reorders by keyboard, sends nothing, stores nothing, leaves the URL alone", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/primeira-visita");
  await page.waitForLoadState("networkidle");
  const stored = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  const before = await stored();
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url()));
  const box = page.getByRole("checkbox", { name: "Vou com crianças" });
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await expect(page.locator(".answer h3").first()).toHaveText("Meus filhos ficam comigo?");
  await expect(page.locator(".answer")).toHaveCount(10);
  expect(sent).toEqual([]);
  expect(await stored()).toBe(before);
  await expect(page).toHaveURL("/pt/primeira-visita");
});

test("Já cheguei opens in one tap from the first screen", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/primeira-visita");
  const link = page.getByRole("banner").getByRole("link", { name: "Já cheguei" });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Que bom que você chegou.");
  await expect(page.getByText("Este não é o prédio")).toBeVisible();
  for (const h of ["A porta certa", "Onde estacionar", "Entrada acessível", "Não encontrou?"]) await expect(page.getByRole("heading", { name: h })).toBeVisible();
});

test("keyboard focus is visible in the dark and in the opened hero", async ({ page }) => {
  await page.goto("/pt");
  await page.reload(); // second view: the light copy is on top
  const button = page.locator("h1 ~ .actions .button");
  for (let i = 0; i < 6 && !(await button.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await expect(page.locator(".opening-light .button")).toHaveCSS("outline-style", "solid");
});

test("essential content works without JavaScript", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`${baseURL}/pt`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Um Lugar de Recomeços");
  await page.getByRole("link", { name: "Planeje sua visita" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sua primeira visita");
  await page.close();
});

test("speculation rules and view transitions are active, with a clean console", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => addEventListener("pagereveal", (e) => { (window as unknown as { vt: boolean }).vt = Boolean((e as unknown as { viewTransition: unknown }).viewTransition); }));
  await page.goto("/pt");
  expect(await page.evaluate(() => HTMLScriptElement.supports("speculationrules") && JSON.parse(document.querySelector('script[type="speculationrules"]')!.textContent!).prerender.length)).toBe(1);
  await page.getByRole("link", { name: "Planeje sua visita" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sua primeira visita");
  expect(await page.evaluate(() => (window as unknown as { vt: boolean }).vt)).toBe(true);
  expect(errors).toEqual([]);
});

test("unknown addresses give a helpful 404", async ({ page }) => {
  const res = await page.goto("/pt/nao-existe");
  expect(res!.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Ir para o início" })).toBeVisible();
});

test("security headers are present", async ({ request }) => {
  const h = (await request.get("/pt")).headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-.+' 'strict-dynamic';/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
});
