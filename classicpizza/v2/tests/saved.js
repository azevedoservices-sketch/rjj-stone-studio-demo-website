// saved data a phone could really hold: from an older version of the site, half written, or edited
const { chromium } = require("playwright"),
  { srv } = require("./ci_v2.js");
const good = { loc: "mar", mode: "pickup", lang: "en", bag: [] },
  it = { i: ["Desserts", "Desserts", "Mouse Cake"], z: "", note: "", q: 1 };
const C = {
  fine: { ...good, bag: [it] },
  "bag has an empty entry": { ...good, bag: [null, it] },
  "bag has an entry of an unknown kind": { ...good, bag: [{ q: 1 }, it] },
  "dish no longer on the menu": { ...good, bag: [{ i: ["Pizza", "Pizza", "Gone"], z: "Large", note: "", q: 1 }, it] },
  "built pizza with a topping we dropped": {
    ...good,
    bag: [{ b: { size: 1, sauce: "tomato", cheese: "regular", tops: { anchovy: "a" } }, q: 1 }, it],
  },
  "built pizza, no toppings list": { ...good, bag: [{ b: { size: 1, sauce: "tomato", cheese: "regular" }, q: 1 }, it] },
  "built pizza, odd size": {
    ...good,
    bag: [{ b: { size: 7, sauce: "tomato", cheese: "regular", tops: {} }, q: 1 }, it],
  },
  "quantity is not a number": { ...good, bag: [{ ...it, q: "abc" }] },
  "quantity is huge": { ...good, bag: [{ ...it, q: 1e9 }] },
  "builder with an unknown cheese": { ...good, b: { size: 1, sauce: "tomato", cheese: "blue", tops: {} } },
  "builder with an odd size": { ...good, b: { size: 5, sauce: "tomato", cheese: "regular", tops: {} } },
  "a pizza from the last visit": {
    ...good,
    b: { size: 0, sauce: "pesto", cheese: "extra", tops: { pepperoni: "a", olive: "r" } },
  },
  "mode unknown": { ...good, mode: "drone" },
  "not even data": "{{{",
  "a list instead": [],
};
srv.listen(0, async () => {
  const b = await chromium.launch();
  let bad = 0;
  const u = `http://localhost:${srv.address().port}/#menu`;
  for (const [n, v] of Object.entries(C)) {
    const x = await b.newContext({ viewport: { width: 390, height: 844 } }),
      p = await x.newPage(),
      E = [];
    p.on("pageerror", e => E.push(e.message));
    await p.addInitScript(
      s => {
        if (!sessionStorage.x) {
          sessionStorage.x = 1;
          localStorage.setItem("classic-pizza", s);
        }
      },
      typeof v == "string" ? v : JSON.stringify(v),
    );
    await p.goto(u);
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const c = document.querySelector("#pan canvas:last-child"),
        d = c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data;
      return {
        items: document.querySelectorAll("#items .item").length,
        price: document.querySelector("#bPrice").textContent,
        count: document.querySelector("#count").textContent,
        sub: document
          .querySelector("#bag")
          .innerText.match(/\$[\d.,NaN]+/g)
          ?.slice(-1)[0],
        pie: d[3] > 0,
        pressed: document.querySelectorAll("#build [aria-pressed=true]").length,
        mode: document.querySelectorAll("[data-mode][aria-pressed=true]").length,
      };
    });
    let add = "";
    try {
      await p.click("#mouseAdd", { timeout: 3000 });
      add = await p.textContent("#count");
    } catch (e) {
      add = "CANNOT ADD";
    }
    const ok =
      !E.length &&
      r.items > 0 &&
      r.price == "$14.49" &&
      /^\d+$/.test(r.count) &&
      /^\d+$/.test(add) &&
      +r.count <= 50 * 9 &&
      r.pie &&
      r.mode > 0 &&
      r.pressed == 3; // every visit starts with a plain large pizza
    if (!ok) bad++;
    console.log(ok ? "ok   " : "BROKEN", n.padEnd(40), JSON.stringify(r), "after adding", add, E.slice(0, 1).join());
    await x.close();
  }
  console.log(bad ? bad + " broken" : "all right");
  await b.close();
  srv.close();
});
