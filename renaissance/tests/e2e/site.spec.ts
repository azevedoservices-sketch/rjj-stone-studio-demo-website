import sharp from "sharp";
import { expect, test } from "@playwright/test";
import { openPreview, PUBLIC, scrollToShare } from "./helpers";

test("public pages carry confirmed facts only, even in their source", async ({ page, request }) => {
  for (const path of PUBLIC.slice(0, -1)) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain("Suite 130");
    expect(html, path).not.toMatch(/Precisa de confirmação|Café de Pastores|reservado\/|Onde posso estacionar|Uma família para pertencer|orar por você/);
  }
  await page.goto("/pt");
  await expect(page.locator(".flag, .preview-bar")).toHaveCount(0);
});

test("every link on every public page goes somewhere real", async ({ page, request }) => {
  const seen = new Set<string>(), queue = ["/pt"], bad: string[] = [];
  while (queue.length) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await request.get(path);
    if (!res.ok()) { bad.push(`${path} ${res.status()}`); continue; }
    if (!res.headers()["content-type"]?.includes("html")) continue;
    await page.goto(path);
    for (const href of await page.locator("a").evaluateAll((a) => a.map((x) => x.getAttribute("href") ?? ""))) {
      if (href.startsWith("/")) queue.push(href.split("#")[0]);
      else if (href.startsWith("#")) { if (href === "#" || !(await page.locator(href).count())) bad.push(`${path} ${href}`); }
      else if (!/^(https:\/\/(www\.youtube\.com|www\.instagram\.com|www\.facebook\.com|www\.google\.com|maps\.apple\.com|waze\.com|wa\.me)\/|tel:\+?\d+$)/.test(href)) bad.push(`${path} ${href}`);
    }
  }
  expect(bad).toEqual([]);
  expect(seen.size).toBeGreaterThan(10);
});

test("what is not ready is not there: forms, English, Spanish, about, live", async ({ request }) => {
  for (const p of ["/en", "/es", "/pt/oracao", "/pt/conectar", "/pt/sobre", "/pt/ao-vivo", "/pt/eventos", "/pt/privacidade", "/pt/ofertar", "/pt/ofertar/recibo", "/pt/ofertar/meus-recibos", "/recibo/x", "/recibo/anual", "/pt/mensagens/cafe-de-pastores", "/reservado/congregacao.webp", "/admin"]) expect((await request.get(p)).status(), p).toBe(404);
  for (const kind of ["oracao", "conexao", "oferta", "meus-recibos"]) expect((await request.post(`/enviar/${kind}`, { data: { text: "x", email: "a@b.co" }, headers: { origin: new URL(test.info().project.use.baseURL!).origin } })).status()).toBe(503);
});

test("private preview needs the key, shows three languages and can be left", async ({ page, request }) => {
  for (const q of ["", "?chave=wrong", "?chave="]) expect((await request.get(`/preview${q}`)).status()).toBe(404);
  await openPreview(page);
  await page.goto("/pt/primeira-visita");
  await page.locator("footer").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/en/visit");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await page.goto("/en");
  await page.getByRole("link", { name: "Sair da prévia" }).click();
  await expect(page.locator(".preview-bar")).toHaveCount(0);
});

test("menu: opens, traps focus, closes with Escape and gives focus back", async ({ page }) => {
  await page.goto("/pt");
  const open = page.getByRole("button", { name: "Menu" });
  await open.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 14; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest("dialog")))).toBe(true); }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await dialog.getByRole("link", { name: "Mensagens" }).click();
  await expect(page).toHaveURL("/pt/mensagens");
});

test("skip link and visible focus", async ({ page }) => {
  await page.goto("/pt");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  const plan = page.locator(".hero-actions .btn");
  for (let i = 0; i < 8 && !(await plan.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(plan).toBeFocused();
  await expect(plan).toHaveCSS("outline-style", "solid");
});

test("video: nothing from YouTube until play is pressed, then the private player opens", async ({ page }) => {
  const youtube: string[] = [];
  await page.route(/youtube|ytimg|google/, (r) => { youtube.push(r.request().url()); return r.fulfill({ contentType: "text/html", body: "<title>player</title>" }); });
  await page.goto("/pt/mensagens/movidos-por-fe");
  await page.waitForLoadState("networkidle");
  expect(youtube).toEqual([]);
  await page.getByRole("button", { name: "Assistir agora" }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/tS68RZPf0oQ\?/);
  await expect.poll(() => youtube.length).toBeGreaterThan(0);
  expect(youtube.every((u) => new URL(u).host === "www.youtube-nocookie.com")).toBe(true);
  await expect(page.getByRole("link", { name: "Abrir no YouTube" })).toBeVisible();
});

test("library: search without accents, filter, empty result and clear", async ({ page }) => {
  await page.goto("/pt/mensagens");
  const items = page.locator(".library-list li");
  await expect(items).toHaveCount(5);
  await page.getByRole("searchbox").fill("presenca");
  await expect(items).toHaveCount(2);
  await page.getByRole("searchbox").fill("");
  await page.getByRole("combobox", { name: /^Série/ }).selectOption("Uma Vida com Propósito");
  await expect(items).toHaveCount(2);
  await page.getByRole("searchbox").fill("zzz");
  await expect(items).toHaveCount(0);
  await page.locator(".library .btn").click();
  await expect(items).toHaveCount(5);
  await items.first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Movidos por Fé");
});

test("two taps from the home page to directions, all with the same address", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/pt");
  await page.locator(".hero-actions .btn").click();
  await expect(page).toHaveURL("/pt/primeira-visita");
  await page.getByRole("link", { name: "Como chegar" }).first().click();
  await expect(page.getByRole("link", { name: "Abrir no Waze" })).toBeInViewport();
  const address = "221 Boston Post Rd East, Suite 130, Marlborough, MA";
  for (const [app, host] of [["Google Maps", "www.google.com"], ["Apple Maps", "maps.apple.com"], ["Waze", "waze.com"]]) {
    const url = new URL((await page.getByRole("link", { name: `Abrir no ${app}` }).getAttribute("href"))!);
    expect(url.host).toBe(host);
    expect([...url.searchParams.values()]).toContain(address);
  }
  await page.getByRole("button", { name: "Copiar endereço" }).click();
  await expect(page.getByText("Endereço copiado")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Salvar no calendário" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\d{4}-\d\d-\d\d\.ics$/);
  const invite = new URL((await page.getByRole("link", { name: "Convidar pelo WhatsApp" }).getAttribute("href"))!).searchParams.get("text")!.split("\n").at(-1)!;
  await page.goto(invite);
  await expect(page.getByText("Alguém convidou você para este culto.")).toBeVisible();
});

test("copy failure shows the address instead of pretending", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) } }));
  await page.goto("/pt/primeira-visita");
  await page.getByRole("button", { name: "Copiar endereço" }).click();
  await expect(page.getByText("Não deu para copiar")).toBeVisible();
});

test("old, broken and hostile invitations still lead to the next service", async ({ page }) => {
  await page.goto("/pt/primeira-visita?convite=domingo-manha-2026-01-04");
  await expect(page.getByText("já aconteceu")).toBeVisible();
  for (const bad of ["nada", "<script>alert(1)</script>", "domingo-manha-2026-13-99"]) {
    await page.goto(`/pt/primeira-visita?convite=${encodeURIComponent(bad)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sua primeira visita");
    await expect(page.locator(".when-time")).toHaveText(/^1[08]h$/);
  }
});

test("first Sunday: buttons, keyboard and step count agree", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/primeira-visita");
  const status = page.locator(".journey-controls [role=status]");
  await expect(status).toHaveText("Passo 1 de 7");
  for (let i = 2; i <= 7; i++) { await page.getByRole("button", { name: "Próximo", exact: true }).click(); await expect(status).toHaveText(`Passo ${i} de 7`); }
  await expect(page.getByRole("button", { name: "Próximo", exact: true })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Depois do culto" })).toBeInViewport();
});

test("planner reorders by keyboard, sends nothing and stores nothing", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/primeira-visita");
  await page.waitForLoadState("networkidle");
  const stored = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  const before = await stored(), sent: string[] = [];
  page.on("request", (r) => sent.push(r.url()));
  const box = page.getByRole("checkbox", { name: "Vou com crianças" });
  await box.focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".answer h3").first()).toHaveText("Meus filhos ficam comigo?");
  await expect(page.locator(".answer")).toHaveCount(10);
  expect([sent, await stored()]).toEqual([[], before]);
});

test("motion: the browser moves everything, no script follows the scroll, and the layout stays put", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cls: number; scrollers: string[] };
    w.cls = 0; w.scrollers = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries() as unknown as { value: number }[]) w.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, ...rest: unknown[]) {
      // React registers one idle, bound handler per event on the page itself. Anything else would be ours.
      if (/^(scroll|wheel|touchmove)$/.test(type) && (this === window || this === document) && !String(rest[0]).includes("[native code]")) w.scrollers.push(type);
      return (add as (...a: unknown[]) => void).call(this, type, ...rest);
    } as typeof add;
  });
  await page.goto("/pt");
  await page.waitForTimeout(1500);
  const first = () => page.locator(".letters svg:visible").first().evaluate((e) => e.getBoundingClientRect().left);
  const start = await first();
  await scrollToShare(page, 0.5);
  await expect.poll(first).toBeLessThan(start - 20);
  const unsafe = await page.evaluate(() => document.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k))).filter((k) => !/^(offset|computedOffset|easing|composite|transform|translate|opacity)$/.test(k)));
  expect(unsafe).toEqual([]);
  await scrollToShare(page, 3);
  expect(await page.evaluate(() => { const w = window as unknown as { cls: number; scrollers: string[] }; return { still: w.cls < 0.05, scrollers: w.scrollers }; })).toEqual({ still: true, scrollers: [] });
});

test("home page: five words, real covers that open a message, and photos only with permission", async ({ page }) => {
  await page.goto("/pt");
  await expect(page.locator(".verb")).toHaveCount(5);
  await expect(page.locator(".post")).toHaveCount(0);
  await expect(page.locator(".rail li")).toHaveCount(5);
  await expect(page.locator(".desk a")).toHaveCount(4);
  const row = page.locator(".rail");
  await page.getByRole("button", { name: "Próximo" }).click();
  await expect.poll(() => row.evaluate((e) => e.scrollLeft)).toBeGreaterThan(100);
  await page.locator(".rail a").first().click();
  await expect(page).toHaveURL("/pt/mensagens/movidos-por-fe");
  await openPreview(page);
  await page.goto("/pt");
  await expect(page.locator(".post")).toHaveCount(7);
  await expect(page.locator(".post .flag")).toHaveCount(7);
});

test("how to take part: only choices that lead somewhere", async ({ page }) => {
  await page.goto("/pt");
  const links = await page.locator(".steps a").evaluateAll((a) => a.map((x) => [x.textContent, x.getAttribute("href")]));
  expect(links).toEqual([["Quero visitar", "/pt/primeira-visita"], ["Quero assistir", "/pt/mensagens"], ["Quero conhecer a igreja", "/pt/comunidade"], ["Quero falar com alguém", "/pt/contato"]]);
  for (const [, to] of links) expect((await page.request.get(to!)).status()).toBe(200);
  await openPreview(page);
  await expect(page.locator(".steps a")).toHaveCount(7);
});

test("giving, before the church opens it: everything can be tried, nothing can be paid", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/ofertar");
  await page.getByRole("button", { name: "$100" }).click();
  await page.getByRole("radio", { name: "Todo mês" }).check();
  await page.getByRole("checkbox").check();
  await page.getByLabel("Nome completo").fill("Ana Lima");
  const paper = page.locator(".paper");
  await expect(page.getByLabel("Nome completo")).toHaveValue("Ana Lima");
  for (const text of ["US$\u00a0103,30", "Todo mês", "Dízimo"]) await expect(paper).toContainText(text);
  await page.getByLabel("Outro valor").fill("1.234,56");
  await expect(paper).toContainText("US$\u00a01.271,75");
  await expect(page.getByRole("button", { name: "Ir para o pagamento" })).toBeDisabled();
  await page.getByRole("link", { name: "Ver um recibo de exemplo" }).click();
  await expect(page.getByText("Não vale como recibo")).toBeVisible();
  await expect(page.locator(".paper-stamp")).toHaveText("Exemplo");
});

test("the amount chosen on the home page opens on the giving page, by tap, ruler, keyboard or typing", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt");
  await page.locator(".tease").getByRole("button", { name: "$250" }).click();
  await page.locator(".tease").getByRole("link", { name: /Ofertar agora/ }).click();
  await expect(page).toHaveURL("/pt/ofertar?valor=250");
  const typed = page.getByLabel("Outro valor"), ruler = page.getByRole("slider", { name: "Valor" });
  await expect(typed).toHaveValue("250");
  await expect(ruler).toHaveAttribute("aria-valuetext", "US$\u00a0250,00");
  await ruler.press("ArrowRight");
  await expect(typed).toHaveValue("300");
  await ruler.press("Home");
  await expect(typed).toHaveValue("");
  // Browsers ignore the mouse while one page turns into the next.
  await page.waitForFunction(() => !document.getAnimations().some((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition")));
  // The middle lies between two stops.
  await ruler.click();
  await expect(typed).toHaveValue(/^1(25|50)$/);
  await typed.fill("12x3,4");
  await expect(typed).toHaveValue("123,4");
  await expect(page.locator(".paper .sr").first()).toHaveText("Total: US$\u00a0123,40");
  // Only whole dollars within the limits are taken from the address.
  for (const [v, shown] of [["25000", "25000"], ["25001", ""], ["-5", ""], ["1e3", ""], ["%3Cb%3E", ""]]) { await page.goto(`/pt/ofertar?valor=${v}`); await expect(typed).toHaveValue(shown); }
});

test("the poster digits always show the amount that will be charged", async ({ page }) => {
  await openPreview(page);
  await page.goto("/pt/ofertar");
  const shown = () => page.locator(".sum-box .digits").evaluate((d) => [...d.children].slice(1).map((c) => (c.tagName === "svg" ? -new DOMMatrix((c.querySelector("g") as SVGGElement).style.transform).f / 1240 : c.className === "digits-comma" ? "," : ".")).join(""));
  for (const v of ["5", "50", "98,76", "1.234,50", "2.500,00"]) {
    await page.getByLabel("Outro valor").fill(v);
    await expect.poll(shown).toBe(v);
    const room = await page.locator(".sum-box").evaluate((b) => b.getBoundingClientRect().right - b.querySelector(".digits")!.lastElementChild!.getBoundingClientRect().right);
    expect(room).toBeGreaterThanOrEqual(-1);
  }
});

test("the direct payment link gives nothing away while giving is closed", async ({ request }) => {
  expect((await request.get("/pagar/50", { maxRedirects: 0 })).headers().location).toBe("/pt");
});

test("the smallest phone, with large letters: the steps and the hours fit", async ({ page }) => {
  await openPreview(page);
  await page.setViewportSize({ width: 320, height: 568 });
  for (const size of ["100%", "200%"]) for (const [path, what] of [["/pt/primeira-visita", ".journey-controls > *"], ["/es/visita", ".journey-controls > *"], ["/pt", ".sunday-hours > *"]]) {
    await page.goto(path);
    await page.addStyleTag({ content: `html { font-size: ${size} !important }` });
    for (const b of await page.locator(what).evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()))) { expect(b.left, path + size).toBeGreaterThanOrEqual(0); expect(b.right, path + size).toBeLessThanOrEqual(320); }
  }
});

test("a page that does not exist answers in the language of its address", async ({ page }) => {
  await openPreview(page);
  await page.goto("/en/nothing-here");
  await expect(page.locator(".header a[href='/en']").first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
});

test("reduced motion: still, short and complete", async ({ browser, baseURL }, info) => {
  const page = await browser.newPage({ viewport: info.project.use.viewport!, reducedMotion: "reduce" });
  await page.goto(`${baseURL}/pt`);
  await scrollToShare(page, 0.3);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.getByRole("heading", { name: "uma família" })).toBeVisible();
  await page.close();
});

test("without JavaScript the whole visit still works", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`${baseURL}/pt`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Um Lugar de Recomeços");
  await expect(page.locator(".verb")).toHaveCount(5);
  await page.locator(".hero-actions .btn").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sua primeira visita");
  await expect(page.locator("main").getByText("Suite 130").first()).toBeVisible();
  await page.goto(`${baseURL}/pt/mensagens`);
  await expect(page.locator(".library-list li")).toHaveCount(5);
  await page.close();
});

test("clean console, all photos load, page data describes the church", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const path of PUBLIC.slice(0, -1)) {
    await page.goto(path);
    await page.locator("img").evaluateAll((list) => list.forEach((i) => { (i as HTMLImageElement).loading = "eager"; }));
    await expect.poll(() => page.locator("img").evaluateAll((list) => list.filter((i) => !(i as HTMLImageElement).naturalWidth).length), path).toBe(0);
  }
  expect(errors).toEqual([]);
  await page.goto("/pt");
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!);
  expect(JSON.stringify(data)).toContain("221 Boston Post Rd East");
  expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toContain("/og.png");
});

test("security headers, and search engines stay out until the address is official", async ({ request }) => {
  const h = (await request.get("/pt")).headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-.+' 'strict-dynamic';/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect(await (await request.get("/pt")).text()).toContain('content="noindex');
});

test("search answers while typing, opens with a key, and works without the mouse", async ({ page }) => {
  await page.goto("/pt");
  await page.keyboard.press("/");
  const box = page.getByRole("dialog", { name: "Buscar no site" });
  await expect(box.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("oracao");
  await expect(box.getByText("Nada encontrado")).toBeVisible();
  await box.getByRole("searchbox").fill("comunhao");
  await expect(box.getByRole("link")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/pt/mensagens/comunhao");
  await page.getByRole("button", { name: "Buscar no site" }).click();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await expect(page.getByRole("button", { name: "Buscar no site" })).toBeFocused();
});

test("the five words fold and none is ever covered by the next", async ({ page }) => {
  await page.goto("/pt");
  const covered = await page.evaluate(async () => {
    const top = document.querySelector(".verbs")!.getBoundingClientRect().top + scrollY, out: string[] = [];
    for (let k = 0; k <= 24; k++) {
      scrollTo({ top: top + (k / 24) * 2.6 * innerHeight, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const at = [...document.querySelectorAll(".verb")].map((v) => ({ word: v.querySelector(".word")!.getBoundingClientRect(), box: v.getBoundingClientRect() }));
      at.slice(0, -1).forEach((v, i) => { if (v.word.bottom > at[i + 1].box.top + 1) out.push(`${k} word ${i + 1}: ${Math.round(v.word.bottom - at[i + 1].box.top)}px`); });
    }
    return out;
  });
  expect(covered).toEqual([]);
});

test("the live wall draws in its own thread, rests out of sight, and stays off when less motion is asked", async ({ page, browser }) => {
  await page.goto("/pt");
  const wall = page.locator(".hero .wall");
  await expect(wall).toHaveAttribute("data-live", "on", { timeout: 10_000 });
  expect(page.workers()).toHaveLength(1);
  // What is really on the screen, with the still picture, the lights and the letters taken away.
  await page.addStyleTag({ content: ".hero > :not(.wall), .header-anchor, .bar, .wall i { visibility: hidden !important } .wall::after { display: none } .wall { background: #000 !important } .wall canvas { transition: none !important }" });
  const picture = async () => { const { data } = await sharp(await page.screenshot()).resize(40, 40).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return [...data]; };
  const a = await picture();
  await page.waitForTimeout(1200);
  const b = await picture();
  expect(Math.max(...a)).toBeGreaterThan(60);
  expect(a.reduce((n, v, k) => n + Math.abs(v - b[k]), 0) / a.length).toBeGreaterThan(0.5);
  await page.evaluate(() => scrollTo({ top: document.querySelector(".verbs")!.getBoundingClientRect().top + scrollY, behavior: "instant" }));
  await expect(wall).toHaveAttribute("data-live", "rest");
  const calm = await browser.newPage({ reducedMotion: "reduce", baseURL: test.info().project.use.baseURL });
  await calm.goto("/pt");
  await calm.waitForTimeout(1500);
  expect(await calm.locator(".wall[data-live], .wall canvas").count()).toBe(0);
  await calm.close();
});
