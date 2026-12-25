// layout.js [folder] [size filter] : does everything sit where it should? Ten screens, both languages.
// Every check here was once a real flaw somebody could see.
process.env.DIST = require("path").resolve(process.argv[2] || __dirname + "/../dist");
const { chromium } = require("playwright"),
  { srv } = require("./ci_v2.js");
const ALL = [
  [320, 560],
  [375, 560],
  [393, 660],
  [430, 760],
  [600, 900],
  [820, 1100],
  [844, 390],
  [1024, 768],
  [1366, 720],
  [1920, 1000],
];
const SIZES = ALL.filter(s => new RegExp(process.argv[3] || ".").test(s.join("x")));
let ok = 0,
  all = 0;
const T = (n, c, x = "") => {
  all++;
  if (c) ok++;
  else console.log("BAD ", n, x);
};

// runs inside the page
async function measure() {
  const $ = q => document.querySelector(q),
    $$ = q => [...document.querySelectorAll(q)],
    R = e => e.getBoundingClientRect(),
    o = {};
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const go = async y => {
    scrollTo({ top: y, behavior: "instant" });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  };
  const Y = q => R($(q)).top + scrollY;
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  o.fav = Math.abs(R($(".favs h2")).left - R($(".fav li")).left);

  // the pizza that stays at the top must let go before the price bar gets there
  o.pan = -999;
  const end = R($("#build .line")).bottom + scrollY;
  if (innerWidth <= 860 && innerHeight > 520)
    for (let y = end - 900; y < end - 60; y += 45) {
      await go(y);
      o.pan = Math.max(o.pan, Math.round(R($(".pan")).bottom - R($("#build .total")).top));
    }
  o.size = 0;
  for (let y = Y(".sheet") - innerHeight + 40; y < Y(".sheet") - 90; y += 60) {
    await go(y);
    if (hit(R($("#oSize")), R($("#build .total")))) o.size++;
  }

  // the round pizza beside the Brazilian dishes
  await go(Y("#brasil") - 80);
  const roll = R($(".br .roll")),
    cx = roll.left + roll.width / 2,
    cy = roll.top + roll.height / 2;
  o.br = [...$$("#brList span"), ...$$("#brList b"), $(".br h2"), $(".br .lead")]
    .filter(e => {
      const g = document.createRange();
      g.selectNodeContents(e);
      return [...g.getClientRects()].some(
        x =>
          Math.hypot(Math.max(x.left - cx, 0, cx - x.right), Math.max(x.top - cy, 0, cy - x.bottom)) < roll.width / 2,
      );
    })
    .map(e => e.textContent.slice(0, 20));

  const slips = $$(".slip").map(e => [...e.querySelectorAll("b")].map(b => Math.round(R(b).top)).join());
  o.slip = slips[0] === slips[1];
  const phones = $$(".place .big").map(e => Math.round(R(e).top));
  o.place = phones[0] === phones[1];
  o.zip = $$(".place p").every(e => {
    const t = e.lastChild,
      i = t.data.search(/\d{5}/),
      a = document.createRange(),
      b = document.createRange();
    a.setStart(t, i);
    a.setEnd(t, i + 5);
    b.setStart(t, i - 3);
    b.setEnd(t, i - 1);
    return Math.abs(R(a).top - R(b).top) < 2;
  });

  // the bag with two dishes in it
  $("#bAdd").click();
  $("#mouseAdd").click();
  $("#openBag").click();
  await wait(250);
  const L = $("#bagL"),
    F = $("#bagF");
  o.bagBtn = [...F.querySelectorAll("a")].every(e => R(e).bottom <= innerHeight && R(e).top >= 0);
  o.bagSee = Math.round(R(L).height);
  o.under = L.scrollHeight - L.scrollTop - L.clientHeight > 12 === F.classList.contains("under");
  o.right =
    R(F).left > R(L).left + 9
      ? 0 /* side by side on a short screen */
      : Math.abs(R(L.querySelector(".ln b+b")).right - R(F.querySelector(".sum>span:last-child")).right);
  $("#bag").close();

  // a dish with two sizes
  $(".fav button").click();
  await wait(200);
  const z = [...$("#pick").querySelectorAll(".opt")].map(R);
  o.pick = z.length === 2 && Math.abs(z[0].top - z[1].top) < 2 && Math.abs(z[0].width - z[1].width) < 2;
  $("#pick").close();

  o.wide = document.documentElement.scrollWidth - innerWidth;
  o.low = $("#own")
    .innerText.split("\n")
    .some(x => /^[a-zà-ú]/.test(x.trim()));
  o.cite = $(".quotes cite").textContent;
  return o;
}

async function one(b, [w, h], lang) {
  const c = await b.newContext({
    viewport: { width: w, height: h },
    isMobile: w < 1000,
    hasTouch: w < 1000,
    locale: lang,
  });
  const p = await c.newPage(),
    er = [],
    N = `${w}x${h} ${lang}: `,
    pt = lang === "pt-BR";
  p.on("pageerror", e => er.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/`);
  await p.evaluate(() => document.getElementById("cpiSkip")?.click());
  await p.waitForTimeout(900);
  const top = await p.evaluate(() => document.querySelector(".cta").innerText.replace(/\s+/g, " ").trim());
  T(
    N + "hero buttons say the right words",
    top === (pt ? "Fazer pedido Monte a sua" : "Start an order Build your own"),
    top,
  );
  const r = await p.evaluate(measure);
  T(N + "favorites line up with their heading", r.fav < 6, r.fav);
  T(N + "pizza never slides under the price bar", r.pan < 0, r.pan);
  T(N + "price bar never covers Size", !r.size, r.size);
  T(N + "the Brazilian pizza covers no words", !r.br.length, r.br.join(" / "));
  T(N + "receipt prices line up", r.slip);
  T(N + "phone numbers line up", r.place);
  T(N + "ZIP stays with MA", r.zip);
  T(N + "bag: both buttons on screen", r.bagBtn);
  T(N + "bag: room to see the dishes", r.bagSee > (h < 420 ? 40 : 110), r.bagSee);
  T(N + "bag: soft edge only when there is more", r.under);
  T(N + "bag: prices sit over the subtotal", r.right < 2, r.right);
  T(N + "sizes side by side", r.pick);
  T(N + "nothing wider than the screen", r.wide <= 0, r.wide);
  T(N + "dates start with a capital", !r.low);
  T(N + "review date in the right language", /August/.test(r.cite) !== pt, r.cite);
  T(N + "no errors", !er.length, er[0]);
  await c.close();
}

srv.listen(0, async () => {
  const b = await chromium.launch(),
    J = SIZES.flatMap(s => [
      [s, "en-US"],
      [s, "pt-BR"],
    ]);
  let i = 0;
  await Promise.all(
    [0, 1, 2].map(async () => {
      while (i < J.length) {
        const j = J[i++];
        await one(b, ...j).catch(e => T(j.join(" "), 0, e.message.slice(0, 200)));
      }
    }),
  );
  console.log(ok + " of " + all + " right");
  await b.close();
  srv.closeAllConnections();
  srv.close();
  process.exitCode = ok === all ? 0 : 1;
});
