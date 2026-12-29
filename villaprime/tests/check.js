// Checks the Villa Prime page in a real browser: node tests/check.js
// Needs Playwright (and axe-core for the accessibility pass; AXE=/path/to/axe.min.js if it is not installed beside it).
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const SITE = path.join(__dirname, "..", "site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".txt": "text/plain" };
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push([true, name]);
    console.log("  ok   " + name);
  } catch (error) {
    results.push([false, name, error.message]);
    console.log("  FAIL " + name + "\n       " + String(error.message).split("\n").join("\n       "));
  }
}
function expect(condition, words) {
  if (!condition) throw new Error(words);
}

function serve() {
  const server = http.createServer((request, response) => {
    if (request.url === "/frame.html") {
      // the page inside a frame that may run scripts and nothing else, the way a preview host shows it
      response.writeHead(200, { "content-type": "text/html" });
      response.end('<!DOCTYPE html><title>frame</title><body style="margin:0"><iframe id="f" sandbox="allow-scripts" src="/index.html" style="border:0;width:100vw;height:100vh"></iframe>');
      return;
    }
    const file = path.join(SITE, decodeURIComponent(request.url.split("?")[0]).replace(/\/$/, "/index.html"));
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store", "access-control-allow-origin": "*" });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function axePath() {
  if (process.env.AXE) return process.env.AXE;
  try {
    return require.resolve("axe-core/axe.min.js");
  } catch {
    return null;
  }
}

/** Mean colour of a patch of the picture that no words or controls cover (upper middle of a 1440x900 screen). */
async function colour(page) {
  const shot = (await page.screenshot({ clip: { x: 500, y: 120, width: 440, height: 300 } })).toString("base64");
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const pen = c.getContext("2d");
    pen.drawImage(img, 0, 0, 64, 64);
    const px = pen.getImageData(0, 0, 64, 64).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += px[i + k];
    return sum.map((v) => v / (px.length / 4));
  }, shot);
}

async function open(browser, base, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options.context });
  if (options.init) await context.addInitScript(options.init);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("page error: " + e.message));
  if (options.route) await options.route(page);
  await page.goto(base + "/index.html" + (options.query ?? "?lang=pt"));
  if (options.wait !== false) await page.waitForFunction(() => /live--(on|still)/.test(document.getElementById("live").className), null, { timeout: 20000 });
  await page.waitForTimeout(options.settle ?? 3200); // the lights come on one by one
  return { context, page, errors };
}

async function fillVip(page, name, phone, email, ok) {
  await page.fill("#vip-name", name);
  await page.fill("#vip-phone", phone);
  await page.fill("#vip-email", email);
  await page.setChecked("#vip-ok", ok);
  await page.click("#vip-form button[type=submit]");
}

/** Signs up one more person, by e-mail, and goes back to the form. */
async function fillVipName(page, name) {
  await page.click("#pass-again");
  await fillVip(page, name, "", "formula@exemplo.com", true);
  await page.waitForSelector("#pass:not([hidden])");
  await page.click("#pass-again");
}

(async () => {
  const server = await serve();
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ args: GL });

  // ---------- words ----------
  console.log("\nWords in three languages");
  const { WORDS, MENU } = await import("file://" + path.join(SITE, "js", "words.js"));
  const html = fs.readFileSync(path.join(SITE, "index.html"), "utf8");
  await check("every key exists in Portuguese, Spanish and English", () => {
    const keys = Object.keys(WORDS.pt);
    for (const lang of ["es", "en"]) {
      const missing = keys.filter((k) => !(k in WORDS[lang]) || !String(WORDS[lang][k]).trim());
      const extra = Object.keys(WORDS[lang]).filter((k) => !(k in WORDS.pt));
      expect(!missing.length && !extra.length, `${lang}: missing ${missing.join(", ") || "none"}; extra ${extra.join(", ") || "none"}`);
    }
  });
  await check("every key used in the page has words", () => {
    const used = new Set();
    for (const m of html.matchAll(/data-t="([^"]+)"/g)) used.add(m[1]);
    for (const m of html.matchAll(/data-t-attr="([^"]+)"/g)) for (const pair of m[1].split(";")) used.add(pair.split(":")[1]);
    const lost = [...used].filter((k) => !(k in WORDS.pt));
    expect(!lost.length, "no words for: " + lost.join(", "));
  });
  await check("the Portuguese written in the page matches the word list", () => {
    const off = [];
    for (const m of html.matchAll(/data-t="([^"]+)"[^>]*>([^<]*)</g)) {
      const text = m[2].replace(/&amp;/g, "&").trim();
      if (text && text !== WORDS.pt[m[1]]) off.push(`${m[1]}: "${text}"`);
    }
    expect(!off.length, off.join("\n"));
  });
  await check("placeholders match across languages", () => {
    const off = [];
    for (const key of Object.keys(WORDS.pt)) {
      const marks = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      for (const lang of ["es", "en"]) if (marks(WORDS[lang][key]) !== marks(WORDS.pt[key])) off.push(`${lang} ${key}`);
    }
    expect(!off.length, off.join(", "));
  });
  await check("every menu line is written in three languages", () => {
    for (const group of MENU) for (const [name, about] of group.items) expect(about.pt && about.es && about.en, name);
  });

  // ---------- the live house ----------
  console.log("\nThe live house (desktop)");
  let { context, page, errors } = await open(browser, base);
  await check("page loads with the live picture on and no errors", async () => {
    expect((await page.getAttribute("#live", "class")).includes("live--on"), "live picture is not on");
    expect(!errors.length, errors.join("\n"));
  });
  let house;
  await check("the picture is lit", async () => {
    house = await colour(page);
    expect(house[0] + house[1] + house[2] > 40, "picture is nearly black: " + house.map(Math.round));
  });
  await check("the desk is open with six faders and five looks", async () => {
    expect(await page.isVisible("#desk"), "desk hidden");
    expect((await page.locator("#strips .fader").count()) === 6, "faders");
    expect((await page.locator("#looks .chip").count()) === 5, "looks");
  });
  await check("a look re-lights the room and moves the faders", async () => {
    await page.click('#looks .chip:has-text("Latina")');
    await page.waitForTimeout(900);
    const latin = await colour(page);
    expect(latin[2] > house[2] * 1.15 && latin[1] < house[1], `no change of colour: ${house.map(Math.round)} -> ${latin.map(Math.round)}`);
    expect((await page.getAttribute('#strips .fader >> nth=5', "aria-valuenow")) === "0", "house fader did not move");
    expect((await page.getAttribute('#looks .chip:has-text("Latina")', "aria-pressed")) === "true", "chip not pressed");
  });
  await check("a fader works from the keyboard and by dragging", async () => {
    const fader = page.locator("#strips .fader").nth(5);
    await fader.focus();
    await page.keyboard.press("End");
    expect((await fader.getAttribute("aria-valuenow")) === "100", "End");
    await page.keyboard.press("ArrowDown");
    expect((await fader.getAttribute("aria-valuenow")) === "95", "ArrowDown");
    const box = await fader.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 2, { steps: 6 });
    await page.mouse.up();
    expect((await fader.getAttribute("aria-valuenow")) === "0", "drag to the bottom gave " + (await fader.getAttribute("aria-valuenow")));
    expect((await page.locator('#looks .chip[aria-pressed="true"]').count()) === 0, "a look is still marked after a manual change");
    expect((await page.textContent("#desk-read")).includes("0%"), "read-out: " + (await page.textContent("#desk-read")));
  });
  await check("the colour button steps through colours", async () => {
    const swatch = page.locator("#strips .swatch").nth(1);
    const before = await swatch.getAttribute("aria-label");
    await swatch.click();
    expect((await swatch.getAttribute("aria-label")) !== before, "label did not change");
    expect((await page.locator("#strips .swatch:not([disabled])").count()) === 3, "three circuits take colour");
  });
  await check("blackout darkens the room and comes back", async () => {
    await page.click("#blackout");
    await page.waitForTimeout(900);
    const dark = await colour(page);
    expect(dark[0] + dark[1] + dark[2] < 14, "not dark: " + dark.map(Math.round));
    expect((await page.getAttribute("#blackout", "aria-pressed")) === "true", "button state");
    await page.click("#blackout");
    await page.waitForTimeout(900);
    const back = await colour(page);
    expect(back[0] + back[1] + back[2] > 30, "did not come back: " + back.map(Math.round));
  });
  await check("the desk closes to a button and opens again", async () => {
    await page.click("#desk-close");
    expect(!(await page.isVisible("#desk")) && (await page.isVisible("#desk-open")), "close");
    expect(await page.evaluate(() => document.activeElement.id === "desk-open"), "focus should go to the button");
    await page.click("#desk-open");
    expect(await page.isVisible("#desk"), "open");
    await page.keyboard.press("Escape");
    expect(!(await page.isVisible("#desk")), "Escape");
    await page.click("#desk-open");
  });
  await check("the sound check turns on and off", async () => {
    await page.click("#sound");
    await page.waitForTimeout(700);
    expect((await page.getAttribute("#sound", "aria-pressed")) === "true", "not on");
    await page.click("#sound");
    expect((await page.getAttribute("#sound", "aria-pressed")) === "false", "not off");
  });
  await check("a night sets its look", async () => {
    await page.click('.night__btn[data-look="prime"]');
    expect((await page.getAttribute('.night__btn[data-look="prime"]', "aria-pressed")) === "true", "night not marked");
    expect((await page.getAttribute('#looks .chip:has-text("Prime")', "aria-pressed")) === "true", "desk look not marked");
    expect((await page.locator(".night").count()) === 4, "four nights");
  });
  await check("scrolling walks through bar, lounge and hall", async () => {
    for (const room of ["bar", "lounge", "salao"]) {
      await page.evaluate((r) => document.querySelector(`.room[data-view="${r}"]`).scrollIntoView({ behavior: "instant", block: "center" }), room);
      await page.waitForFunction((r) => document.getElementById("live").dataset.view === r, room, { timeout: 8000 });
      await page.waitForTimeout(700);
      const lit = await colour(page);
      expect(lit[0] + lit[1] + lit[2] > 12, room + " is dark: " + lit.map(Math.round));
    }
    expect(!(await page.isVisible("#desk")) && (await page.isVisible("#desk-open")), "desk should fold away during the tour");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForFunction(() => document.getElementById("live").dataset.view === "palco", null, { timeout: 8000 });
  });
  await check("past the live area the desk and its button are gone", async () => {
    await page.evaluate(() => document.getElementById("vip").scrollIntoView({ behavior: "instant" }));
    await page.waitForTimeout(400);
    expect(!(await page.isVisible("#desk")) && !(await page.isVisible("#desk-open")), "still visible");
  });
  await check("the picture survives losing the graphics context", async () => {
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const gl = document.getElementById("stage").getContext("webgl");
      const lose = gl.getExtension("WEBGL_lose_context");
      lose.loseContext();
      await new Promise((r) => setTimeout(r, 300));
      lose.restoreContext();
    });
    await page.waitForTimeout(1500);
    const lit = await colour(page);
    expect(lit[0] + lit[1] + lit[2] > 30, "black after restore");
    expect(!errors.length, errors.join("\n"));
  });

  // ---------- languages ----------
  console.log("\nLanguages");
  for (const [lang, tag, title] of [["es", "es", "Las luces son tuyas."], ["en", "en", "The lights are yours."], ["pt", "pt-BR", "As luzes são suas."]]) {
    await check(`switches to ${lang}`, async () => {
      await page.click(`.top .lang [data-lang="${lang}"]`);
      expect((await page.getAttribute("html", "lang")) === tag, "html lang");
      expect((await page.textContent("#hero-title")) === title, "title");
      const empty = await page.evaluate(() => [...document.querySelectorAll("[data-t]")].filter((el) => !el.textContent.trim()).map((el) => el.dataset.t));
      expect(!empty.length, "empty: " + empty.join(", "));
      expect((await page.textContent(".night__name")) === WORDS[lang]["night.latina"], "nights not translated");
      expect((await page.textContent(".menu__name")) === WORDS[lang]["menu.house"], "menu not translated");
      expect((await page.getAttribute("#strips .fader", "aria-label")) === WORDS[lang]["ch.neon"], "desk not translated");
    });
  }
  await check("the browser's language is used on a first visit", async () => {
    const other = await open(browser, base, { context: { locale: "es-MX" }, query: "", settle: 300 });
    expect((await other.page.getAttribute("html", "lang")) === "es", "got " + (await other.page.getAttribute("html", "lang")));
    await other.context.close();
  });

  // ---------- reservations ----------
  console.log("\nReservations");
  const submitBook = () => page.click("#book-form button[type=submit]");
  const bookError = async () => ((await page.isVisible("#book-error")) ? (await page.textContent("#book-error")).trim() : "");
  await check("the plan has 12 tables and 3 lounges", async () => {
    expect((await page.locator('#plan .seat').count()) === 15, "seats: " + (await page.locator("#plan .seat").count()));
  });
  await check("refuses a request with no table", async () => {
    await submitBook();
    expect((await bookError()) === WORDS.pt["err.pick"], await bookError());
  });
  await check("refuses more people than the chosen tables seat", async () => {
    await page.click('#plan .seat[data-id="M3"]');
    await page.fill("#people", "6");
    await submitBook();
    expect((await bookError()).includes("6"), await bookError());
    expect(await page.locator("#picked").evaluate((el) => el.classList.contains("picked--short")), "shortfall not marked");
  });
  await check("a seat can be chosen from the keyboard", async () => {
    await page.focus('#plan .seat[data-id="M4"]');
    await page.keyboard.press("Enter");
    expect((await page.getAttribute('#plan .seat[data-id="M4"]', "aria-pressed")) === "true", "not chosen");
    expect((await page.textContent("#picked-list")) === "M3, M4", await page.textContent("#picked-list"));
  });
  await check("refuses a missing name and a short phone", async () => {
    await submitBook();
    expect((await bookError()) === WORDS.pt["err.name"], await bookError());
    await page.fill("#book-name", "Ana Souza");
    await page.fill("#book-phone", "555");
    await submitBook();
    expect((await bookError()) === WORDS.pt["err.phone"], await bookError());
    expect((await page.getAttribute("#book-phone", "aria-invalid")) === "true", "field not marked");
  });
  await check("refuses a party larger than the room unless it is a private event", async () => {
    await page.fill("#book-phone", "(508) 555-0100");
    await page.fill("#people", "90");
    await submitBook();
    expect((await bookError()).includes("72"), await bookError());
    await page.fill("#people", "0");
    await submitBook();
    expect((await bookError()) === WORDS.pt["err.people"], await bookError());
    await page.fill("#people", "6");
  });
  await check("a good request is noted, with code and seats, and kept on this device", async () => {
    await page.fill("#book-note", "Bolo às 22h");
    await submitBook();
    expect(await page.isVisible("#book-done"), "confirmation not shown");
    const text = await page.textContent("#book-done-text");
    expect(/VP-R-[A-Z2-9]{4}/.test(text) && text.includes("M3, M4") && text.includes("Ana Souza") && text.includes("Bolo às 22h"), text);
    expect((await page.textContent("#book-done-title")).startsWith("Ana"), "title");
    expect(!(await page.isVisible("#book-wa")) && (await page.isVisible("#book-wa-off")), "WhatsApp should be off until the house number is set");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("villaprime.book")));
    expect(saved.length === 1 && saved[0].people === 6 && saved[0].seats.join() === "M3,M4", JSON.stringify(saved));
  });
  await check("the request can be copied", async () => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.click("#book-copy");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.includes("Ana Souza"), copied);
  });
  await check("a private event needs no table", async () => {
    await page.click("#book-again");
    await page.check("#kind-private", { force: true });
    await page.fill("#people", "100");
    await page.fill("#book-name", "Rui Lima");
    await page.fill("#book-phone", "+1 508 555 0111");
    await submitBook();
    expect(await page.isVisible("#book-done"), await bookError());
    expect((await page.textContent("#book-done-text")).includes(WORDS.pt["book.whole"]), "whole house");
    await page.click("#book-again");
  });

  // ---------- VIP list ----------
  console.log("\nVIP list");
  const vipError = async () => ((await page.isVisible("#vip-error")) ? (await page.textContent("#vip-error")).trim() : "");
  await check("refuses a sign-up without name, contact or consent", async () => {
    await fillVip(page, "", "", "", false);
    expect((await vipError()) === WORDS.pt["err.name"], await vipError());
    await fillVip(page, "Bia Reis", "", "", false);
    expect((await vipError()) === WORDS.pt["err.contact"], await vipError());
    await fillVip(page, "Bia Reis", "12", "", false);
    expect((await vipError()) === WORDS.pt["err.phone"], await vipError());
    await fillVip(page, "Bia Reis", "", "bia@", false);
    expect((await vipError()) === WORDS.pt["err.email"], await vipError());
    await fillVip(page, "Bia Reis", "", "bia@exemplo.com", false);
    expect((await vipError()) === WORDS.pt["err.consent"], await vipError());
  });
  let vipCode = "";
  await check("a good sign-up gives a pass with name, code and QR code", async () => {
    await fillVip(page, "Bia Reis", "", "bia@exemplo.com", true);
    await page.waitForSelector("#pass:not([hidden])", { timeout: 8000 });
    const pass = await page.evaluate(() => {
      const img = document.getElementById("pass-img");
      const canvas = document.getElementById("pass-canvas");
      const px = canvas.getContext("2d").getImageData(72 + 22, 1096 + 22, 286, 286).data;
      let dark = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i] < 60) dark += 1;
      return { src: img.src.slice(0, 22), w: img.naturalWidth, h: img.naturalHeight, alt: img.alt, dark: dark / (px.length / 4) };
    });
    expect(pass.src === "data:image/png;base64," && pass.w === 1080 && pass.h === 1500, JSON.stringify(pass));
    expect(pass.dark > 0.25 && pass.dark < 0.75, "QR code looks empty: " + pass.dark);
    vipCode = (pass.alt.match(/VP-[A-Z2-9]{6}/) || [""])[0];
    expect(vipCode && pass.alt.includes("Bia Reis"), pass.alt);
  });
  await check("the same person gets the same pass again", async () => {
    await page.click("#pass-again");
    await fillVip(page, "Bia", "", "BIA@exemplo.com", true);
    await page.waitForSelector("#pass:not([hidden])");
    expect((await page.getAttribute("#pass-img", "alt")).includes(vipCode), "a second code was issued");
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("villaprime.vip")).length === 1), "saved twice");
    await page.click("#pass-again");
  });

  // ---------- house panel ----------
  console.log("\nHouse panel");
  const future = await page.evaluate(() => {
    const d = new Date(Date.now() + 40 * 86400000);
    return d.toISOString().slice(0, 10) + "T21:00";
  });
  await check("opens and lists what was saved on this device", async () => {
    await page.click("#panel-open");
    expect(await page.isVisible("#panel"), "panel closed");
    expect((await page.textContent("#panel-vip-count")) === "1" && (await page.textContent("#panel-book-count")) === "2", "counts");
    expect((await page.textContent("#panel-vip")).includes("bia@exemplo.com"), "VIP row");
    expect((await page.textContent("#panel-book")).includes("Casa inteira"), "booking row");
  });
  await check("refuses an opening date in the past and a short WhatsApp number", async () => {
    await page.check("#state-date", { force: true });
    await page.fill("#panel-date", "2020-01-01T21:00");
    await page.click("#panel-form button[type=submit]");
    expect(await page.isVisible("#panel-error"), "no error for a past date");
    await page.fill("#panel-date", future);
    await page.fill("#panel-whatsapp", "123");
    await page.click("#panel-form button[type=submit]");
    expect(await page.isVisible("#panel-error"), "no error for a short number");
  });
  await check("an opening date turns on the countdown, dated nights and dated bookings", async () => {
    await page.fill("#panel-whatsapp", "+1 508 555 0100");
    await page.fill("#panel-hours", "Qui a dom, 18h à 1h");
    await page.click("#panel-form button[type=submit]");
    expect((await page.textContent("#panel-saved")).startsWith("Salvo"), await page.textContent("#panel-saved"));
    await page.click("#panel-close");
    expect(await page.isVisible("#countdown"), "countdown hidden");
    const days = Number(await page.textContent("#cd-d"));
    expect(days >= 38 && days <= 41, "days left: " + days);
    expect((await page.textContent("#status-text")).includes("21"), await page.textContent("#status-text"));
    expect((await page.locator('.night__acts a[href^="https://calendar.google.com/"]').count()) === 4, "calendar links");
    expect(await page.isVisible("#when"), "date field hidden");
    expect((await page.getAttribute("#when", "min")) === future.slice(0, 10), "earliest date");
    expect((await page.textContent("#foot-hours")) === "Qui a dom, 18h à 1h", "hours");
  });
  await check("a night's Reserve button fills in its date; a request needs a date and offers WhatsApp", async () => {
    await page.click('#book-form label:has(#kind-table)');
    await page.click('#plan .seat[data-id="L2"]');
    await page.fill("#people", "8");
    await page.fill("#book-name", "Caio Prado");
    await page.fill("#book-phone", "5085550123");
    await submitBook();
    expect((await bookError()).length > 0 && (await page.getAttribute("#when", "aria-invalid")) === "true", "a date should be required");
    await page.locator(".night__acts button").first().click();
    const date = await page.inputValue("#when");
    expect(date >= future.slice(0, 10), "date: " + date);
    await submitBook();
    expect(await page.isVisible("#book-done"), await bookError());
    const href = await page.getAttribute("#book-wa", "href");
    expect(href.startsWith("https://wa.me/15085550100?text=") && decodeURIComponent(href).includes("Caio Prado"), href);
    expect(!(await page.isVisible("#book-wa-off")), "note should be gone");
  });
  await check("two people on one phone get two passes; the same number written differently is the same person", async () => {
    await fillVip(page, "Ana Lima", "(508) 555-0177", "", true);
    await page.waitForSelector("#pass:not([hidden])");
    const ana = (await page.getAttribute("#pass-img", "alt")).match(/VP-[A-Z2-9]{6}/)[0];
    await page.click("#pass-again");
    await fillVip(page, "Bruno Lima", "(508) 555-0177", "", true);
    await page.waitForSelector("#pass:not([hidden])");
    const bruno = await page.getAttribute("#pass-img", "alt");
    expect(bruno.includes("Bruno Lima") && !bruno.includes(ana), "Bruno got Ana's pass: " + bruno);
    await page.click("#pass-again");
    await fillVip(page, "ana", "+1 508 555 0177", "", true);
    await page.waitForSelector("#pass:not([hidden])");
    expect((await page.getAttribute("#pass-img", "alt")).includes(ana), "Ana got a second pass");
    await fillVipName(page, '=HYPERLINK("http://x","a")');
  });
  await check("in the panel: notes show, a click between its parts keeps it open, a copied list cannot run as a formula", async () => {
    await page.click("#panel-open");
    await page.click("#panel-vip-copy");
    await page.waitForFunction(() => document.getElementById("toast").classList.contains("toast--on"));
    const seen = await page.evaluate(() => {
      const toast = document.getElementById("toast");
      const box = toast.getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === toast || toast.closest("dialog[open]") !== null;
    });
    expect(seen, "the note is hidden behind the panel");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.includes("'=HYPERLINK") && !/(^|\t|\n)=HYPERLINK/.test(copied), "formula copied as it is: " + copied.slice(0, 200));
    const gap = await page.evaluate(() => {
      const box = document.getElementById("panel").getBoundingClientRect();
      return { x: box.left + 6, y: box.top + box.height / 2 };
    });
    await page.mouse.click(gap.x, gap.y);
    expect(await page.isVisible("#panel"), "a click inside the panel closed it");
    await page.mouse.click(8, 8);
    expect(!(await page.isVisible("#panel")), "a click outside did not close it");
  });
  await check("erasing asks twice, then clears everything", async () => {
    await fillVip(page, "Ana Lima", "(508) 555-0177", "", true); // leaves a pass on show
    await page.waitForSelector("#pass:not([hidden])");
    await page.click("#panel-open");
    await page.click("#panel-wipe");
    expect((await page.textContent("#panel-vip-count")) === "4", "erased on the first press");
    await page.click("#panel-wipe");
    expect((await page.textContent("#panel-vip-count")) === "0" && (await page.textContent("#panel-book-count")) === "0", "not erased");
    await page.click("#panel-close");
    expect(!(await page.isVisible("#pass")) && !(await page.isVisible("#book-done")), "a name or request is still on show after erasing");
    expect(!(await page.isVisible("#countdown")), "countdown should be gone");
    expect((await page.textContent("#status-text")) === WORDS.pt["status.tba"], "status");
  });
  await check("no errors were logged along the way", async () => {
    expect(!errors.length, errors.join("\n"));
  });
  await context.close();

  // ---------- when things are missing ----------
  console.log("\nWhen things are missing");
  await check("without WebGL: still pictures, no desk, nights and rooms still change the picture", async () => {
    const still = await open(browser, base, {
      init: () => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          return /webgl/.test(type) ? null : real.call(this, type, ...rest);
        };
      },
      settle: 600,
    });
    const p = still.page;
    expect((await p.getAttribute("#live", "class")).includes("live--still"), "not in still mode");
    expect(await p.isVisible("#nogl"), "no explanation shown");
    expect(!(await p.isVisible("#desk")) && !(await p.isVisible("#desk-open")), "desk shown without a picture to control");
    await p.click('.night__btn[data-look="latina"]');
    await p.waitForFunction(() => document.getElementById("poster").getAttribute("src") === "media/palco-latina.webp", null, { timeout: 5000 });
    await p.evaluate(() => document.querySelector('.room[data-view="bar"]').scrollIntoView({ behavior: "instant", block: "center" }));
    await p.waitForFunction(() => document.getElementById("poster").getAttribute("src") === "media/bar.webp", null, { timeout: 5000 });
    const lit = await colour(p);
    expect(lit[0] + lit[1] + lit[2] > 30, "still picture is dark");
    expect(!still.errors.length, still.errors.join("\n"));
    await still.context.close();
  });
  await check("without WebGL on a phone the still stage is the upright one, in every scene", async () => {
    const still = await open(browser, base, {
      context: { viewport: { width: 390, height: 844 } },
      init: () => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          return /webgl/.test(type) ? null : real.call(this, type, ...rest);
        };
      },
      settle: 600,
    });
    const p = still.page;
    expect((await p.evaluate(() => document.getElementById("poster").currentSrc)).endsWith("media/palcotall.webp"), "first picture: " + (await p.evaluate(() => document.getElementById("poster").currentSrc)));
    await p.click('.night__btn[data-look="prime"]');
    await p.waitForFunction(() => document.getElementById("poster").currentSrc.endsWith("media/palcotall-prime.webp"), null, { timeout: 5000 });
    expect(!still.errors.length, still.errors.join("\n"));
    await still.context.close();
  });
  await check("a picture that fails to load falls back to the still picture", async () => {
    const broken = await open(browser, base, { route: (p) => p.route("**/palco-led.webp", (r) => r.abort()), settle: 600 });
    expect((await broken.page.getAttribute("#live", "class")).includes("live--still"), "not in still mode");
    await broken.context.close();
  });
  await check("with motion reduced the house is lit at once and nothing moves", async () => {
    const calm = await open(browser, base, { context: { reducedMotion: "reduce" }, settle: 2000 });
    const lit = await colour(calm.page);
    expect(lit[0] + lit[1] + lit[2] > 40, "dark: " + lit.map(Math.round));
    const again = await colour(calm.page);
    expect(Math.abs(again[0] - lit[0]) < 0.6, "the picture is still moving");
    expect(!calm.errors.length, calm.errors.join("\n"));
    await calm.context.close();
  });
  await check("with storage refused the forms still work for the visit", async () => {
    const sealed = await open(browser, base, {
      init: () => {
        Object.defineProperty(window, "localStorage", { get: () => { throw new Error("refused"); } });
      },
      settle: 400,
    });
    const p = sealed.page;
    await fillVip(p, "Lia Melo", "508 555 0199", "", true);
    await p.waitForSelector("#pass:not([hidden])", { timeout: 8000 });
    await p.click("#panel-open");
    expect((await p.textContent("#panel-vip-count")) === "1", "sign-up lost");
    expect(!sealed.errors.length, sealed.errors.join("\n"));
    await sealed.context.close();
  });

  await check("inside a locked-down frame: live picture, sign-up with pass, request and panel all work", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const outer = await context.newPage();
    const errors = [];
    // the browser itself logs that the frame may not use the clipboard; the page copes with that, which is checked below
    outer.on("console", (m) => m.type() === "error" && !/Clipboard API has been blocked/.test(m.text()) && errors.push(m.text()));
    outer.on("pageerror", (e) => errors.push("page error: " + e.message));
    await outer.goto(base + "/frame.html");
    const p = outer.frames().find((f) => f.url().endsWith("/index.html"));
    await p.waitForFunction(() => /live--(on|still)/.test(document.getElementById("live").className), null, { timeout: 20000 });
    expect((await p.getAttribute("#live", "class")).includes("live--on"), "live picture is not on: " + (await p.getAttribute("#live", "class")));
    await outer.waitForTimeout(3000);
    const lit = await colour(outer);
    expect(lit[0] + lit[1] + lit[2] > 40, "dark: " + lit.map(Math.round));
    await fillVip(p, "Lia Melo", "508 555 0199", "", true);
    await p.waitForSelector("#pass:not([hidden])", { timeout: 8000 });
    expect((await p.getAttribute("#pass-img", "src")).startsWith("data:image/png;base64,"), "the pass has no picture");
    await p.click('#plan .seat[data-id="M1"]');
    await p.fill("#book-name", "Lia Melo");
    await p.fill("#book-phone", "5085550199");
    await p.click("#book-form button[type=submit]");
    expect(await p.isVisible("#book-done"), "request not noted");
    await p.click("#book-copy");
    // such a frame may refuse every way of copying; then the page must say so and select the text instead
    await p.waitForFunction((words) => words.includes(document.getElementById("toast").textContent), [WORDS.en["toast.copied"], WORDS.en["toast.copyfail"]], { timeout: 3000 }); // no ?lang= in a frame: the browser's English
    await p.click("#panel-open");
    expect((await p.textContent("#panel-vip-count")) === "1" && (await p.textContent("#panel-book-count")) === "1", "panel counts");
    await p.click("#panel-vip-copy");
    await p.click("#panel-wipe");
    await p.click("#panel-wipe");
    await p.click("#panel-close");
    await p.click('.top .lang [data-lang="es"]');
    expect((await p.textContent("#hero-title")) === "Las luces son tuyas.", "language");
    expect(!errors.length, errors.join("\n"));
    await context.close();
  });

  await check("saved data of the wrong kind never breaks the page", async () => {
    const bad = await open(browser, base, {
      init: () => {
        localStorage.setItem("villaprime.config", '{"state":"date","date":"2027-02-06T21:00Z","whatsapp":5,"hours":["x"]}');
        localStorage.setItem("villaprime.vip", '[null, 7, {"name": {"a": 1}, "code": "VP-AAAAAA", "phone": 5085550100}]');
        localStorage.setItem("villaprime.book", '[{"seats": "M1", "when": 20270206, "people": "many", "kind": "x"}, "text"]');
      },
      settle: 400,
    });
    const p = bad.page;
    expect((await p.textContent("#status-text")) === WORDS.pt["status.tba"], "a broken date should fall back to no date");
    expect((await p.locator(".night").count()) === 4 && (await p.locator(".menu__item").count()) > 8, "nights or menu missing");
    await p.click("#panel-open");
    expect((await p.textContent("#panel-vip-count")) === "1" && (await p.textContent("#panel-book-count")) === "1", "rows that are not records should be dropped");
    await p.click("#panel-close");
    await fillVip(p, "Lia Melo", "508 555 0199", "", true);
    await p.waitForSelector("#pass:not([hidden])", { timeout: 8000 });
    expect(!bad.errors.length, bad.errors.join("\n"));
    await bad.context.close();
  });
  await check("house time is right on the days the clocks change", async () => {
    const at = await browser.newPage();
    await at.goto(base + "/index.html");
    const got = await at.evaluate(async () => {
      const { houseTime } = await import("./js/i18n.js");
      return ["2027-03-14T03:30", "2027-03-14T01:30", "2027-11-07T03:00", "2027-11-07T00:30", "2027-07-04T21:00", "2027-02-06T21:00"].map((wall) => houseTime(wall).toISOString());
    });
    const want = ["2027-03-14T07:30:00.000Z", "2027-03-14T06:30:00.000Z", "2027-11-07T08:00:00.000Z", "2027-11-07T04:30:00.000Z", "2027-07-05T01:00:00.000Z", "2027-02-07T02:00:00.000Z"];
    expect(got.join() === want.join(), got.join(" "));
    await at.close();
  });
  await check("a room whose pictures fail keeps the live picture, and loads on the next try", async () => {
    let block = true;
    const flaky = await open(browser, base, { route: (p) => p.route("**/lounge-led.webp", (r) => (block ? r.abort() : r.continue())), settle: 2800 });
    const p = flaky.page;
    const to = (room) => p.evaluate((r) => document.querySelector(r).scrollIntoView({ behavior: "instant", block: "center" }), room);
    await to('.room[data-view="lounge"]');
    await p.waitForTimeout(1500);
    expect((await p.getAttribute("#live", "class")).includes("live--on"), "the live picture was given up");
    block = false;
    await to('.room[data-view="bar"]');
    await p.waitForFunction(() => document.getElementById("live").dataset.view === "bar", null, { timeout: 8000 });
    await to('.room[data-view="lounge"]');
    await p.waitForFunction(() => document.getElementById("live").dataset.view === "lounge", null, { timeout: 8000 });
    await flaky.context.close();
  });

  // ---------- phones, tablets, wide screens ----------
  console.log("\nScreens");
  const sizes = [[360, 740], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
  for (const [w, h] of sizes) {
    await check(`${w}x${h}: nothing wider than the screen, in three languages`, async () => {
      const at = await open(browser, base, { context: { viewport: { width: w, height: h } }, settle: 500 });
      for (const lang of ["pt", "es", "en"]) {
        await at.page.evaluate((l) => document.querySelector(`.lang--foot [data-lang="${l}"]`).click(), lang);
        const wide = await at.page.evaluate(() => {
          const limit = document.documentElement.clientWidth;
          const out = [];
          for (const el of document.querySelectorAll("body *")) {
            if (el.closest("dialog, #plan svg, .panel__table, .live__stage")) continue; // the stage clips its own picture
            const box = el.getBoundingClientRect();
            if (box.width && (box.right > limit + 1 || box.left < -1) && getComputedStyle(el).position !== "fixed") out.push(`${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(" ")[0]} ${Math.round(box.left)}..${Math.round(box.right)}`);
          }
          return { scroll: document.documentElement.scrollWidth, limit, out: out.slice(0, 6) };
        });
        expect(wide.scroll <= wide.limit && !wide.out.length, `${lang}: page ${wide.scroll}px on ${wide.limit}px; ${wide.out.join("; ")}`);
      }
      expect(!at.errors.length, at.errors.join("\n"));
      await at.context.close();
    });
  }
  await check("an upright screen gets the stage rendered upright, a wide one the wide stage, and turning it swaps them", async () => {
    const asked = [];
    const turn = await open(browser, base, { context: { viewport: { width: 390, height: 844 } }, route: (p) => p.on("request", (r) => /media\/palco/.test(r.url()) && asked.push(r.url().split("/media/")[1])), settle: 2500 });
    expect(asked.includes("palcotall-neon.webp") && !asked.includes("palco-neon.webp"), "upright: " + asked.join(" "));
    expect((await turn.page.getAttribute("#live", "data-view")) === "palco", "the room is still called the stage");
    await turn.page.setViewportSize({ width: 844, height: 390 });
    await turn.page.waitForTimeout(2500);
    expect(asked.includes("palco-neon.webp"), "turned wide: " + asked.join(" "));
    expect((await turn.page.getAttribute("#live", "class")).includes("live--on") && !turn.errors.length, turn.errors.join("\n"));
    await turn.context.close();
    const wide = [];
    const desk = await open(browser, base, { route: (p) => p.on("request", (r) => /media\/palco/.test(r.url()) && wide.push(r.url().split("/media/")[1])), settle: 2500 });
    expect(wide.includes("palco-neon.webp") && !wide.some((f) => f.startsWith("palcotall")), "wide: " + wide.join(" "));
    await desk.context.close();
  });
  await check("on a phone the desk opens as a sheet and things are large enough to tap", async () => {
    const phone = await open(browser, base, { context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } });
    const p = phone.page;
    expect(!(await p.isVisible("#desk")) && (await p.isVisible("#desk-open")), "desk should start folded");
    await p.tap("#desk-open");
    const box = await p.locator("#desk").boundingBox();
    expect(box && box.width >= 388 && Math.abs(box.y + box.height - 844) < 2, "desk is not a full-width sheet at the bottom: " + JSON.stringify(box));
    await p.tap("#desk-close");
    const tiny = await p.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll("a, button, input, textarea, [role=slider], .seat")) {
        if (el.closest("[hidden], dialog") || el.classList.contains("skip")) continue;
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        if (Math.min(box.width, box.height) < 24) out.push(`${el.tagName.toLowerCase()}#${el.id || el.className.baseVal || el.className} ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
      return out;
    });
    expect(!tiny.length, "smaller than 24px: " + tiny.join("; "));
    expect(!phone.errors.length, phone.errors.join("\n"));
    await phone.context.close();
  });

  // ---------- accessibility ----------
  console.log("\nAccessibility");
  const axe = axePath();
  if (!axe) console.log("  skip (axe-core not found; set AXE=/path/to/axe.min.js)");
  else {
    const source = fs.readFileSync(axe, "utf8");
    const run = async (p, label) => {
      await p.evaluate(source);
      const found = await p.evaluate(async () => {
        const result = await window.axe.run(document, { resultTypes: ["violations"] });
        return result.violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      });
      expect(!found.length, label + "\n" + found.join("\n"));
    };
    for (const [w, h, label] of [[1440, 900, "desktop"], [390, 844, "phone"]]) {
      await check(`axe finds nothing on ${label}`, async () => {
        const at = await open(browser, base, { context: { viewport: { width: w, height: h } }, settle: 3200 });
        await run(at.page, "page");
        if (await at.page.isVisible("#desk-open")) await at.page.click("#desk-open");
        await run(at.page, "desk open");
        await fillVip(at.page, "Bia Reis", "", "bia@exemplo.com", true);
        await at.page.waitForSelector("#pass:not([hidden])");
        await at.page.click('#plan .seat[data-id="M1"]');
        await at.page.fill("#book-name", "Ana Souza");
        await at.page.fill("#book-phone", "5085550100");
        await at.page.click("#book-form button[type=submit]");
        await run(at.page, "after sign-up and request");
        await at.page.click("#panel-open");
        await run(at.page, "panel open");
        await at.context.close();
      });
    }
  }

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r[0]);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
