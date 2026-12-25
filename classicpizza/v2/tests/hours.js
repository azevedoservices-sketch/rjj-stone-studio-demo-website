// hours.js: what the Open sign says at real moments, Massachusetts time, for both kitchens
const ROOT = require("path").resolve(__dirname, "../..");
const { chromium } = require("playwright");
const U = "file://" + ROOT + "/v2/site/index.html";
// when (with the Massachusetts offset), kitchen, language, sign, line beside it
const CASES = [
  ["2026-12-24T09:30:00-05:00", "mar", "en-US", "Closed", "Opens today at 10 AM"],
  ["2026-12-24T14:00:00-05:00", "mar", "en-US", "Open", "until 6 PM"],
  ["2026-12-24T18:30:00-05:00", "mar", "en-US", "Closed", "Opens Saturday at 10 AM"],
  ["2026-12-24T18:30:00-05:00", "mar", "pt-BR", "Fechado", "Abre sábado às 10h"],
  ["2026-12-24T14:00:00-05:00", "mil", "en-US", "Call first", "Holiday hours may be different"],
  ["2026-12-25T13:00:00-05:00", "mar", "en-US", "Closed", "Opens tomorrow at 10 AM"],
  ["2026-12-25T13:00:00-05:00", "mil", "pt-BR", "Ligue antes", "O horário pode mudar no feriado"],
  ["2026-12-26T22:30:00-05:00", "mil", "en-US", "Open", "until 11 PM"],
  ["2026-12-30T23:00:00-05:00", "mar", "en-US", "Closed", "Holiday hours next. Please call"],
  ["2027-01-01T12:00:00-05:00", "mar", "en-US", "Call first", "Holiday hours may be different"],
  ["2027-03-28T12:00:00-04:00", "mar", "en-US", "Call first", "Holiday hours may be different"], // Easter
  ["2027-11-25T12:00:00-05:00", "mil", "en-US", "Call first", "Holiday hours may be different"], // Thanksgiving
  ["2027-06-08T12:00:00-04:00", "mar", "en-US", "Open", "until 10 PM"],
];
(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const [when, loc, locale, sign, line] of CASES) {
    // the visitor's own time zone must not matter
    const c = await b.newContext({ locale, timezoneId: "Asia/Tokyo", viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date(when));
    await p.goto(U);
    await p.evaluate(l => document.querySelector(`[data-loc="${l}"]`).click(), loc);
    const got = await p.evaluate(() => [neon.textContent, until.textContent, own.hidden ? "" : own.innerText]);
    const ok = got[0] === sign && got[1] === line;
    if (!ok) bad++;
    console.log(
      ok ? "ok   " : "WRONG",
      when.slice(0, 16),
      loc,
      locale,
      "|",
      got.slice(0, 2).join(" "),
      got[2] ? "| " + got[2] : "",
    );
    await c.close();
  }
  console.log(bad ? bad + " wrong" : "all right");
  await b.close();
})();
