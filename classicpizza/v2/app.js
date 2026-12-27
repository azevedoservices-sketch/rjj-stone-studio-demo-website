"use strict";
{
  // a ring around the chosen button is for people using a keyboard; a finger or a mouse never leaves one behind
  {
    const h = document.documentElement.classList;
    addEventListener("pointerdown", () => h.add("tap"), true);
    addEventListener(
      "keydown",
      e => {
        if (e.key == "Tab" || !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) h.remove("tap");
      },
      true,
    );
    addEventListener("touchstart", () => {}, { passive: true });
  }
  const $ = s => document.querySelector(s),
    $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"),
    usd = n => "$" + n.toFixed(2);
  const MENU = __MENU__;
  // Topping prices, small and large, as measured on the restaurant's online ordering on December 24, 2026.
  // step: what the 1st, 2nd, 3rd and every later topping adds. Two half toppings count as one. Grilled chicken counts as two, and so does olive oil & garlic.
  const PRICE = {
    step: [
      [1, 1, 1, 1.49],
      [1.5, 1, 1, 2.49],
    ],
    sauce: [1, 1.99],
    cheese: [1, 1.99],
  };
  const WORDS = __WORDS__;
  const KITCHENS = {
    mar: {
      n: "Marlborough",
      a: "72 Hosmer St, Marlborough, MA 01752",
      p: "508-485-6999",
      o: "https://order.foodtecsolutions.com/ordering/classicpizza1/intro",
    },
    mil: {
      n: "Milford",
      a: "179 Main St, Milford, MA 01757",
      p: "508-473-1119",
      o: "https://order.foodtecsolutions.com/ordering/classicpizza1-milford/intro",
    },
  };
  const LIVE = __LIVE__; // true only in the build for the restaurant's own address
  const HOURS = [
    [11, 22],
    [10, 22],
    [10, 22],
    [10, 22],
    [10, 22],
    [10, 23],
    [10, 23],
  ];
  // Days with their own hours: [opens, closes] on a 24 hour clock, 0 for closed. From classicpizza1.com, checked December 24, 2026.
  // A holiday that is not listed here never says "Open". The sign asks people to call instead.
  const SPECIAL_DAYS = { "2026-12-24": { mar: [10, 18] }, "2026-12-25": { mar: 0 } };
  const STORAGE_KEY = "classic-pizza";
  let state = { loc: "mar", mode: "pickup", lang: /^pt/i.test(navigator.language) ? "pt" : "en", bag: [] };
  try {
    const o = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (o && KITCHENS[o.loc] && WORDS[o.lang] && Array.isArray(o.bag))
      state = { ...state, ...o, mode: o.mode == "delivery" ? "delivery" : "pickup" };
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  };
  const t = (k, ...a) => {
    const v = WORDS[state.lang][k] ?? WORDS.en[k];
    return typeof v == "string" ? v.replace(/\{(\d)\}/g, (_, i) => a[i]) : v;
  };
  let toastT;
  const toast = m => {
    const e = $("#toast");
    e.textContent = m;
    e.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => e.classList.remove("on"), 2200);
  };

  /* ---------- pizza drawing for the builder and tracker ---------- */
  // name, name in Portuguese, pieces, drawn size
  const TOPPINGS = {
    pepperoni: ["Pepperoni", "Pepperoni", 17, 21],
    sausage: ["Sausage", "Linguiça americana", 16, 20],
    bacon: ["Bacon", "Bacon", 14, 25],
    ham: ["Ham", "Presunto", 15, 21],
    beef: ["Hamburger", "Carne moída", 18, 22],
    chicken: ["Grilled chicken", "Frango grelhado", 14, 23],
    mushroom: ["Mushrooms", "Cogumelos", 16, 21],
    onion: ["Onions", "Cebola", 12, 22],
    pepper: ["Green peppers", "Pimentão", 12, 22],
    olive: ["Black olives", "Azeitona preta", 18, 13],
    golive: ["Green olives", "Azeitona verde", 18, 13],
    tomato: ["Tomatoes", "Tomate", 12, 20],
    broccoli: ["Broccoli", "Brócolis", 13, 21],
    pineapple: ["Pineapple", "Abacaxi", 13, 24],
    feta: ["Feta", "Feta", 20, 17],
    corn: ["Corn", "Milho", 26, 17],
    catupiry: ["Catupiry", "Catupiry", 11, 25],
    palm: ["Hearts of palm", "Palmito", 13, 18],
  };
  const SAUCES = { tomato: 1, alfredo: 1, pesto: 1, bbq: 1, garlic: 1 };
  // What the phone saved last time is checked before it is used. It can come from an older version of the site, with a topping that is gone, or be damaged.
  const isPizza = b =>
    !!b &&
    (b.size === 0 || b.size === 1) &&
    SAUCES[b.sauce] === 1 &&
    ["light", "regular", "extra"].includes(b.cheese) &&
    !!b.tops &&
    typeof b.tops == "object" &&
    Object.entries(b.tops).every(([k, h]) => Array.isArray(TOPPINGS[k]) && ["l", "a", "r"].includes(h));
  const isLine = x =>
    !!x &&
    (x.b
      ? isPizza(x.b)
      : Array.isArray(x.i) && x.i.length == 3 && x.i.every(w => typeof w == "string") && typeof x.z == "string");
  state.bag = state.bag.filter(isLine).map(x => ({ ...x, q: Math.min(50, Math.max(1, Math.round(x.q) || 1)) }));
  if (!isPizza(state.b)) delete state.b;
  const still = matchMedia("(prefers-reduced-motion:reduce)"),
    phone = matchMedia("(max-width:860px)");
  const TOPPING_NAMES = Object.keys(TOPPINGS);
  // Pictures load when they are first needed. img() gives the picture if it is ready, or null and calls back later.
  // A picture that fails or hangs is tried again by itself, a little later each time, and at once when the phone is back online.
  // The waits differ from phone to phone, so a crowd whose pictures failed together does not come back together.
  const pictures = {},
    spread = ms => ms * (0.7 + 0.6 * Math.random());
  let pictureVersion = 0;
  function drop(e) {
    e.onload = e.onerror = null;
    e.removeAttribute("src");
  }
  function loadPicture(i) {
    const e = new Image(),
      bad = () => {
        clearTimeout(i.t);
        drop(e);
        i.k++;
        i.t = i.k < 9 && setTimeout(() => loadPicture(i), spread(Math.min(30000, 500 * 2 ** i.k)));
      };
    e.onload = () => {
      clearTimeout(i.t);
      i.el = e;
      i.ok = 1;
      pictureVersion++;
      const L = [...i.cbs];
      i.cbs.clear();
      L.forEach(f => f());
    };
    e.onerror = bad;
    i.asked = e;
    i.t = setTimeout(bad, 9000 + 4000 * i.k);
    e.src = "media/" + i.n;
  }
  function getPicture(n, cb) {
    let i = pictures[n];
    if (!i) {
      i = pictures[n] = { n, k: 0, ok: 0, cbs: new Set() };
      loadPicture(i);
    }
    if (i.ok) return i.el;
    cb && i.cbs.add(cb);
    return null;
  }
  // while the opening film is loading, the other pictures wait their turn
  const begin = f => {
    const t0 = Date.now(),
      w = () => (window.cpi === true && !window.cpiGot && Date.now() - t0 < 26000 ? setTimeout(w, 150) : f());
    w();
  };
  const retryPictures = () => {
    if (!document.hidden)
      for (const n in pictures) {
        const i = pictures[n];
        if (!i.ok && i.k) {
          clearTimeout(i.t);
          i.k = 1;
          // let go of a download that is stuck, and wait a moment, or the browser joins the new request to the old one
          drop(i.asked);
          i.t = setTimeout(() => loadPicture(i), 60);
        }
      }
  };
  addEventListener("online", retryPictures);
  addEventListener("pageshow", retryPictures);
  document.addEventListener("visibilitychange", retryPictures);
  const retryTag = e => {
    const n = +(e.dataset.k || 0);
    if (n < 6 && !/^data:/.test(e.src)) {
      e.dataset.k = n + 1;
      setTimeout(
        () => {
          const s = e.src;
          e.removeAttribute("src");
          e.src = s;
        },
        spread(1000 * 2 ** n),
      );
    }
  };
  document.addEventListener(
    "error",
    e => {
      if (e.target.tagName == "IMG") retryTag(e.target);
    },
    true,
  );
  $$("img").forEach(e => {
    if (e.src && e.complete && !e.naturalWidth) retryTag(e);
  });
  // Small copies of every sauce and topping are part of the page itself, so there is always a pizza in the pan, whatever the signal.
  const miniPizzas = new Image(),
    miniToppings = new Image(),
    MINI_ORDER = ["tomato", "alfredo", "pesto", "bbq", "garlic"];
  miniPizzas.src = "{{mini}}";
  miniToppings.src = getComputedStyle(document.documentElement)
    .getPropertyValue("--mt")
    .trim()
    .slice(4, -1)
    .replace(/["']/g, "");
  const toppingSheet = cb => {
    const i = getPicture("tops.webp", cb);
    if (i) document.documentElement.style.setProperty("--tops", 'url("media/tops.webp")');
    return i || (miniToppings.naturalWidth ? miniToppings : null);
  };
  // One scale for both sizes: a topping is as big on a small pizza as on a large one, so a small simply holds fewer.
  const LARGE_R = 206.9,
    SMALL_R = LARGE_R * 0.7,
    radiusOf = o => (o.size ? LARGE_R : SMALL_R),
    baseFile = (o, raw) => (raw ? `raw_${o.sauce}.webp` : `${o.size ? "l" : "s"}_${o.sauce}_${o.cheese}.webp`);
  function pieces(o, k) {
    const j = TOPPING_NAMES.indexOf(k),
      R = radiusOf(o),
      n = o.size ? TOPPINGS[k][2] : Math.max(5, Math.round(TOPPINGS[k][2] * 0.55)),
      s = TOPPINGS[k][3] * 1.12,
      L = [];
    for (let i = 0; i < n; i++) {
      const q = Math.min(R * 0.75 * Math.sqrt((i + 0.35 + ((j * 0.37) % 1) * 0.6) / n) + 3, R * 0.88 - s),
        a = (j % 2 ? -1 : 1) * i * 2.39996 + j * 1.93 + 0.4,
        x = q * Math.cos(a) + 7 * Math.cos(i * 5.3 + j),
        y = q * Math.sin(a) + 7 * Math.sin(i * 4.1 + j * 2);
      if ((o.tops[k] == "l" && x > -8) || (o.tops[k] == "r" && x < 8)) continue;
      L.push({ k, j, i, x, y, s, a: ((((i * 73 + j * 31) % 76) - 38) * Math.PI) / 180 });
    }
    return L;
  }
  function drawTopping(c, A, p, px, e = 1) {
    const u = 1 - e,
      s = p.s * (1 + u * 0.55);
    c.save();
    c.globalAlpha = Math.min(1, e * 2.2);
    c.shadowColor = "#2a0a00b0";
    c.shadowBlur = (4 + u * 18) * px;
    c.shadowOffsetY = (2.6 + u * 24) * px;
    c.translate(p.x, p.y - u * 42);
    c.rotate(p.a);
    const z = A.naturalWidth / 3;
    c.drawImage(A, (p.i % 3) * z, p.j * z, z, z, -s, -s, 2 * s, 2 * s);
    c.restore();
  }
  // the whole pizza seen from above, centred on 0,0. skip: a topping that is still landing
  function drawPizza(c, o, px, cb, { skip, raw } = {}) {
    const R = radiusOf(o),
      n = baseFile(o, raw),
      B = getPicture(n, cb),
      A = Object.keys(o.tops).length ? toppingSheet(cb) : 1;
    if (B) raw ? c.drawImage(B, -R * 1.03, -R * 1.03, R * 2.06, R * 2.06) : c.drawImage(B, -240, -240, 480, 480);
    else {
      // not here yet: the same pizza from a picture we already have, drawn at the right size, else the copy inside the page
      let m = null,
        z = 1;
      for (const y of [o.cheese, "regular", "light", "extra"])
        for (const s of [o.size, 1 - o.size]) {
          const k = pictures[baseFile({ size: s, sauce: o.sauce, cheese: y })];
          if (!m && k?.ok) {
            m = k.el;
            z = (240 * R) / (s ? LARGE_R : SMALL_R);
          }
        }
      if (m) c.drawImage(m, -z, -z, 2 * z, 2 * z);
      else {
        if (!miniPizzas.naturalWidth) return false;
        const g = miniPizzas.naturalHeight;
        z = (240 * R) / LARGE_R;
        c.drawImage(miniPizzas, MINI_ORDER.indexOf(o.sauce) * g, 0, g, g, -z, -z, 2 * z, 2 * z);
      }
    }
    if (A) for (const k in o.tops) if (k != skip) for (const p of pieces(o, k)) drawTopping(c, A, p, px);
    return true;
  }
  function fitCanvas(cv, css, n = 480) {
    const w = Math.max(1, Math.round(css * Math.min(devicePixelRatio || 1, 2)));
    if (cv.width != w) cv.width = cv.height = w;
    const c = cv.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, w);
    c.setTransform(w / n, 0, 0, w / n, w / 2, w / 2);
    return [c, w / n];
  }
  const icon = k =>
    `<i class="ic" style="background-position:0 ${(TOPPING_NAMES.indexOf(k) / (TOPPING_NAMES.length - 1)) * 100}%"></i>`;
  const topName = k => TOPPINGS[k][state.lang == "pt" ? 1 : 0];
  function describe(o) {
    const a = [t(o.size ? "large" : "small")];
    if (o.sauce != "tomato") a.push(t(o.sauce));
    if (o.cheese != "regular") a.push(t("s3") + ": " + t(o.cheese).toLowerCase());
    for (const k in o.tops)
      a.push(topName(k) + (o.tops[k] == "a" ? "" : " (" + t(o.tops[k] == "l" ? "left" : "right") + ")"));
    return a.join(", ");
  }

  /* ---------- menu ---------- */
  const BRAZILIAN_DISHES =
    /catupiry|portuguesa|tropical|^california$|moda da casa|carne de sol|romeu|brazilian|frango pass|costela|pastel|kib[ie]|espetinho|coxinha|bolinho|manjubinha|lombinho|picanha|^x-|guarana|plantains|yuca/i;
  const TABS = {
    Pizza: ["Pizza"],
    Brazilian: null,
    Calzone: ["Calzone"],
    Subs: ["Subs", "Grinders", "Griddle", "Clubs"],
    Platters: ["Platters"],
    Pasta: ["Pasta"],
    Salads: ["Salads"],
    Sides: ["Sides"],
    Desserts: ["Desserts"],
    Drinks: ["Drinks", "Chips"],
  };
  const pricesOf = (m, loc = state.loc) => m[loc == "mar" ? 4 : 5],
    findDish = (c, n) => MENU.findIndex(m => m[0] == c && m[2] == n);
  const isBrazilian = m => BRAZILIAN_DISHES.test(m[2]) || m[1] == "Brazilian Burgers";
  let tab = "Pizza",
    showAll = false;
  const sizeName = n => (n == "Small" ? t("small") : n == "Large" ? t("large") : n);
  const priceText = m => {
    const p = pricesOf(m);
    return p.length > 1
      ? p.map(x => `${esc(sizeName(x[0]))} ${usd(x[1])}`).join(" · ")
      : (p[0][0] && p[0][0] != "Large" ? esc(sizeName(p[0][0])) + " " : "") + usd(p[0][1]);
  };
  function drawMenu() {
    const q = $("#q").value.trim(),
      n = x =>
        x
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, ""),
      k = n(q);
    $("#tabs").innerHTML = Object.keys(TABS)
      .map(c => `<button data-tab="${c}" aria-pressed="${!q && c == tab}">${esc(t("cat")[c])}</button>`)
      .join("");
    const L = MENU.map((m, i) => [m, i]).filter(
      ([m]) =>
        pricesOf(m) &&
        (q
          ? n(m[2] + " " + m[3] + " " + m[1]).includes(k)
          : tab == "Brazilian"
            ? isBrazilian(m)
            : TABS[tab].includes(m[0])),
    );
    const CUT = innerWidth > 860 ? 12 : 4,
      more = L.length > CUT + 2 && !showAll && !q ? L.length : 0;
    if (more) L.length = CUT;
    const G = {};
    for (const x of L) (G[q || tab == "Brazilian" ? x[0][0] : x[0][1]] ??= []).push(x);
    const one = Object.keys(G).length < 2;
    $("#items").innerHTML = L.length
      ? Object.entries(G)
          .map(
            ([g, a]) =>
              (one ? "" : `<h3>${esc(g)}</h3>`) +
              `<div class="grid">` +
              a
                .map(
                  ([m, i]) =>
                    `<div class="item"><b>${esc(m[2])}</b><button class="add" data-add="${i}" aria-label="${esc(t("addbag") + ": " + m[2])}">+</button>${m[3] ? `<p>${esc(m[3])}</p>` : ""}<em>${priceText(m)}</em></div>`,
                )
                .join("") +
              "</div>",
          )
          .join("") +
        (more ? `<p class="more"><button class="btn o" id="more">${esc(t("all", more))}</button></p>` : "")
      : `<p class="lead">${esc(t("none", q))}</p>`;
  }
  // a shorter list must not leave you in another part of the page: go back to where the list starts
  function listTop() {
    const T = $(".tools"),
      i = $("#items").getBoundingClientRect().top,
      bar =
        getComputedStyle(T).position == "sticky" ? $("header").offsetHeight + T.offsetHeight : $("header").offsetHeight;
    if (i < bar - 2) scrollBy({ top: i - bar, behavior: "instant" });
  }
  function openDish(i) {
    const m = MENU[i],
      p = pricesOf(m);
    if (!p) return toast(t("off", KITCHENS[state.loc].n));
    let z = 0;
    const d = $("#pick");
    d.innerHTML = `<button class="x" data-close aria-label="${esc(t("close"))}">×</button><h2 id="pickT">${esc(fullName(m))}</h2>${m[3] ? `<p>${esc(m[3])}</p>` : "<p></p>"}${p.length > 1 ? `<div class="opts" role="group" aria-label="${esc(t("choose"))}">${p.map((x, j) => `<button class="opt" data-z="${j}" aria-pressed="${!j}">${esc(sizeName(x[0]))} <span>${usd(x[1])}</span></button>`).join("")}</div>` : ""}<label for="nt">${esc(t("note"))}</label><textarea id="nt" maxlength="140" placeholder="${esc(t("noteP"))}"></textarea><button class="btn" id="go"></button>`;
    const lab = () => ($("#go").textContent = t("addbag") + " · " + usd(p[z][1]));
    lab();
    d.querySelectorAll("[data-z]").forEach(
      b =>
        (b.onclick = () => {
          z = +b.dataset.z;
          d.querySelectorAll("[data-z]").forEach(x => x.setAttribute("aria-pressed", x == b));
          lab();
        }),
    );
    $("#go").onclick = () => {
      addToBag({ i: [m[0], m[1], m[2]], z: p[z][0], note: $("#nt").value.trim() });
      d.close();
      toast(t("added", fullName(m)));
    };
    d.showModal();
  }

  /* ---------- bag ---------- */
  const sameLine = (a, b) => JSON.stringify({ ...a, q: 0 }) == JSON.stringify({ ...b, q: 0 });
  function addToBag(x) {
    const e = state.bag.find(y => sameLine(x, y));
    e ? (e.q = Math.min(e.q + 1, 50)) : state.bag.push({ ...x, q: 1 });
    save();
    drawBag();
  }
  const pizzaPrice = o => {
    const z = o.size,
      P = PRICE.step[z];
    let c = pricesOf(MENU[findDish("Pizza", "Cheese")])[z][1],
      h = o.sauce == "garlic" ? 4 : 0;
    for (const [k, s] of Object.entries(o.tops)) h += (s == "a" ? 2 : 1) * (k == "chicken" ? 2 : 1);
    for (let i = 0; i < Math.ceil(h / 2); i++) c += P[Math.min(i, 3)];
    if (["alfredo", "pesto", "bbq"].includes(o.sauce)) c += PRICE.sauce[z];
    if (o.cheese == "extra") c += PRICE.cheese[z];
    return Math.round(c * 100) / 100;
  };
  const fullName = ([c, g, n]) => {
    const w =
      g == "Slice"
        ? state.lang == "pt"
          ? "fatia"
          : "slice"
        : c == "Pizza" && g == "Pizza"
          ? "pizza"
          : c == "Calzone" && !/calzone/i.test(n)
            ? "calzone"
            : "";
    return !w ? n : state.lang == "pt" ? w[0].toUpperCase() + w.slice(1) + " " + n : n + " " + w;
  };
  function lineInfo(x) {
    if (x.b) return { n: t("byo"), d: describe(x.b), p: pizzaPrice(x.b) };
    const m = MENU.find(m => m[0] == x.i[0] && m[1] == x.i[1] && m[2] == x.i[2]),
      p = m && pricesOf(m),
      s = p && p.find(y => y[0] == x.z);
    return { n: fullName(x.i), d: [sizeName(x.z), x.note].filter(Boolean).join(" · "), p: s ? s[1] : null };
  }
  const UPSELL = [
    ["Sides", "Garlic Bread w/Cheese"],
    ["Desserts", "Mouse Cake"],
    ["Drinks", "Guarana"],
  ];
  function upsell() {
    const L = UPSELL.map(([c, n]) => findDish(c, n)).filter(
      i => pricesOf(MENU[i]) && !state.bag.some(x => x.i && x.i[2] == MENU[i][2]),
    );
    return L.length
      ? `<div class="up"><b>${esc(t("up"))}</b>${L.map(i => `<button data-quick="${i}">${esc(MENU[i][2].replace("Guarana", "Guaraná").replace("w/C", "w/ C"))} <span>+ ${usd(pricesOf(MENU[i])[0][1])}</span></button>`).join("")}</div>`
      : "";
  }
  function drawBag() {
    const L = state.bag.map(lineInfo),
      n = state.bag.reduce((a, x) => a + x.q, 0),
      sum = L.reduce((a, x, i) => a + (x.p ?? 0) * state.bag[i].q, 0);
    $("#count").textContent = n;
    $("#bagL").innerHTML = L.length
      ? L.map(
          (x, i) =>
            `<div class="ln ${x.p == null ? "off" : ""}"><b>${esc(x.n)}</b><b>${x.p == null ? "" : usd(x.p * state.bag[i].q)}</b><p>${esc(x.p == null ? t("off", KITCHENS[state.loc].n) : x.d)}</p><div class="qty"><button data-q="${i},-1" aria-label="${esc(t("rem") + ": " + x.n)}">−</button><span>${state.bag[i].q}</span><button data-q="${i},1" aria-label="${esc(t("more") + ": " + x.n)}" ${x.p == null ? "disabled" : ""}>+</button></div></div>`,
        ).join("") +
        upsell() +
        `<p class="fine al">${esc(t("al"))}</p>`
      : `<p class="lead">${esc(t("empty"))}</p>`;
    $("#bagF").innerHTML = L.length
      ? `<p><b>${esc(t(state.mode))}</b> · ${KITCHENS[state.loc].a.replace("MA ", "MA&nbsp;")}</p><div class="sum"><span>${esc(t("sub"))}${n > 1 ? ` <small>${esc(t("nit", n))}</small>` : ""}</span><span>${usd(sum)}</span></div><p class="fine">${esc(t("tax"))}</p><a class="btn" id="place" target="_blank" rel="noopener" href="${KITCHENS[state.loc].o}">${esc(t("place"))}</a><a class="btn o" href="tel:+1${KITCHENS[state.loc].p.replace(/-/g, "")}">${esc(t("real", KITCHENS[state.loc].p))}</a>`
      : `<a class="btn" href="#menu" data-close>${esc(t("browse"))}</a>`;
  }

  /* ---------- builder ---------- */
  const yourPizza = {
    size: 1,
    sauce: "tomato",
    cheese: "regular",
    tops: { pepperoni: "a", mushroom: "l", olive: "r" },
  };
  if (state.b) Object.assign(yourPizza, state.b);
  const SAUCE_COLORS = { tomato: "#c2391a", alfredo: "#f3e4bd", pesto: "#5f7d22", bbq: "#5e1c0b", garlic: "#e6b04c" };
  const extraCost = (x, y) => {
    const d = pizzaPrice({ ...yourPizza, ...x }) - pizzaPrice({ ...yourPizza, ...y });
    return d > 0.004 ? ` <small>+${usd(d)}</small>` : "";
  };
  function drawBuilder(anim) {
    const opt = (el, k, v) =>
      ($(el).innerHTML = v
        .map(
          ([a, b]) =>
            `<button class="opt" data-b="${k},${a}" aria-pressed="${String(yourPizza[k]) == String(a)}">${b}</button>`,
        )
        .join(""));
    const c = pricesOf(MENU[findDish("Pizza", "Cheese")]);
    opt(
      "#oSize",
      "size",
      [
        ["small", 26],
        ["large", 37],
      ].map(([n, d], i) => [
        i,
        `<i style="--d:${d}px"></i><span><b>${esc(t(n))}</b><span>${usd(c[i][1])}</span></span>`,
      ]),
    );
    opt(
      "#oSauce",
      "sauce",
      Object.keys(SAUCES).map(k => [
        k,
        `<span class="sw" style="background:${SAUCE_COLORS[k]}"></span>` +
          esc(t(k)) +
          extraCost({ sauce: k }, { sauce: "tomato" }),
      ]),
    );
    opt(
      "#oCheese",
      "cheese",
      ["light", "regular", "extra"].map(k => [k, esc(t(k)) + extraCost({ cheese: k }, { cheese: "regular" })]),
    );
    $("#oTops").innerHTML = Object.keys(TOPPINGS)
      .map(
        k =>
          `<div class="top ${yourPizza.tops[k] ? "on" : ""}"><button data-top="${k}" aria-pressed="${!!yourPizza.tops[k]}">${icon(k)}${esc(topName(k))}</button><span class="half" role="group" aria-label="${esc(topName(k))}">${[
            ["l", "left"],
            ["a", "whole"],
            ["r", "right"],
          ]
            .map(
              ([h, w]) =>
                `<button class="${h}" data-half="${k},${h}" aria-label="${esc(t(w))}" aria-pressed="${yourPizza.tops[k] == h}"><i></i></button>`,
            )
            .join("")}</span></div>`,
      )
      .join("");
    state.b = yourPizza;
    save();
    if (!tracker.run && !tracker.s) {
      tracker.o = structuredClone(yourPizza);
      if (trackerReady) {
        trackerShown = "";
        drawTracker();
      }
    }
    panCanvas.setAttribute("aria-label", describe(yourPizza));
    if (!anim) drawPan();
    if (document.documentElement.classList.contains("rdy"))
      getPicture(baseFile({ ...yourPizza, size: 1 - yourPizza.size }));
    $("#bPrice").textContent = usd(pizzaPrice(yourPizza));
    const n = Object.keys(yourPizza.tops).length;
    $("#bDesc").textContent =
      t(yourPizza.size ? "large" : "small") +
      ". " +
      (n
        ? Object.keys(yourPizza.tops).slice(0, 2).map(topName).join(", ") + (n > 2 ? " +" + (n - 2) : "")
        : t("cheeseonly"));
  }
  // The pan on the counter. from: the size it is changing from, q: 0 to 1 of that change, drop/ms: a topping that is landing
  const panCanvas = $("#pan canvas:last-child");
  let panShown = null,
    panRun = 0;
  function drawSizeRing(c, o, a) {
    if (a <= 0) return;
    const R = radiusOf({ size: o.size ? 0 : 1 }) * 1.086;
    c.save();
    c.globalAlpha = a;
    c.strokeStyle = "#fff";
    c.lineWidth = 2.4;
    c.setLineDash([9, 9]);
    c.shadowColor = "#000";
    c.shadowBlur = 6;
    c.beginPath();
    c.arc(0, 0, R, 0, 7);
    c.stroke();
    c.setLineDash([]);
    const u = 480 / (panCanvas.clientWidth || 320),
      f = 14 * u;
    c.font = `700 ${f}px "DM Sans",sans-serif`;
    const w = t(o.size ? "small" : "large"),
      W = c.measureText(w).width + f * 1.5,
      y = o.size ? -R : R - f * 0.35;
    c.shadowBlur = 0;
    c.globalAlpha = Math.min(1, a * 1.6);
    c.fillStyle = "#15110f";
    c.beginPath();
    c.roundRect ? c.roundRect(-W / 2, y - f * 0.85, W, f * 1.7, f) : c.rect(-W / 2, y - f * 0.85, W, f * 1.7);
    c.fill();
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(w, 0, y + 1);
    c.restore();
  }
  const again = () => drawPan();
  function drawPan({ from, q = 1, drop, ms, ghost } = {}) {
    const css = panCanvas.clientWidth || 320,
      [c, px] = fitCanvas(panCanvas, css);
    let ok;
    const pie = (o, z, a) => {
      c.save();
      c.globalAlpha = a;
      c.scale(z, z);
      c.save();
      c.shadowColor = "#000c";
      c.shadowBlur = 26 * px;
      c.shadowOffsetY = 17 * px;
      c.fillStyle = "#1a1412";
      c.beginPath();
      c.arc(0, 0, radiusOf(o) * 1.07, 0, 7);
      c.fill();
      c.restore();
      if (a < 1 || z != 1) {
        const k = o === yourPizza ? "new" : "old",
          f = (drawPan[k] ??= document.createElement("canvas"));
        if (f.key != JSON.stringify([o, px, pictureVersion])) {
          const [d] = fitCanvas(f, (480 * px) / Math.min(devicePixelRatio || 1, 2));
          if (drawPizza(d, o, px, again)) f.key = JSON.stringify([o, px, pictureVersion]);
        }
        c.globalAlpha = a;
        c.drawImage(f, -240, -240, 480, 480);
        ok = true;
      } else ok = drawPizza(c, o, px, again, { skip: drop });
      c.restore();
    };
    if (from != null && q < 1) {
      const o = { ...yourPizza, size: from },
        zn = radiusOf(yourPizza) / radiusOf(o),
        e = 1 - Math.pow(1 - q, 3) * Math.cos(q * 5.2),
        z = 1 + (zn - 1) * e;
      pie(o, z, 1);
      pie(yourPizza, z / zn, Math.min(1, q * 1.6));
    } else pie(yourPizza, 1, 1);
    if (drop) {
      const A = toppingSheet();
      if (A)
        for (const p of pieces(yourPizza, drop)) {
          const e = Math.max(
            0,
            Math.min(1, (ms - (p.i < 7 ? p.i * 45 + 430 : 150 + p.i * 26)) / (p.i < 7 ? 120 : 260)),
          );
          if (e) drawTopping(c, A, p, px, p.i < 7 ? 0.8 + 0.2 * e : 1 - (1 - e) ** 3);
        }
    }
    drawSizeRing(c, yourPizza, ghost ?? (yourPizza.size ? 0 : 0.62));
    panShown = ok;
  }
  const animatePan = (ms, f) => {
    const id = ++panRun,
      t0 = performance.now(),
      g = n => {
        if (id != panRun) return;
        const m = n - t0;
        f(Math.min(m, ms));
        m < ms ? requestAnimationFrame(g) : drawPan();
      };
    requestAnimationFrame(g);
  };
  function animateSize(from) {
    if (still.matches || !panShown) return drawPan();
    animatePan(yourPizza.size ? 1700 : 760, m =>
      drawPan({
        from,
        q: Math.min(1, m / 680),
        ghost: yourPizza.size ? Math.min(1, (1700 - m) / 500) * 0.8 : Math.min(0.62, m / 900),
      }),
    );
  }
  // The pieces you tap leave the tile and land on the pizza.
  function animateTopping(k, box) {
    if (still.matches || !panShown) return drawPan();
    const P = panCanvas.getBoundingClientRect(),
      u = P.width / 480,
      seen = P.bottom > 60 && P.top < innerHeight;
    if (seen && box)
      for (const p of pieces(yourPizza, k).filter(p => p.i < 7)) {
        const s = p.s * u * 2,
          e = document.createElement("i");
        e.className = "ic fly";
        e.style.cssText = `width:${s}px;height:${s}px;background-position:${(p.i % 3) * 50}% ${(p.j / (TOPPING_NAMES.length - 1)) * 100}%`;
        document.body.append(e);
        const x0 = box.left + box.width / 2 - s / 2,
          y0 = box.top + box.height / 2 - s / 2,
          x1 = P.left + P.width / 2 + p.x * u - s / 2,
          y1 = P.top + P.height / 2 + p.y * u - s / 2,
          z = box.width / s,
          f = (x, y, r, z) => `translate(${x}px,${y}px) rotate(${r}rad) scale(${z})`;
        e.animate(
          [
            { transform: f(x0, y0, 0, z), opacity: 0 },
            { opacity: 1, offset: 0.12 },
            {
              transform: f((x0 + x1) / 2, Math.min(y0, y1) - 26 + (y0 - y1) * 0.18, p.a + 2.4, Math.max(1.5, z)),
              offset: 0.56,
            },
            { transform: f(x1, y1, p.a + 6.2832, 1), opacity: 1 },
          ],
          { duration: 470, delay: p.i * 45, easing: "cubic-bezier(.35,.1,.5,1)", fill: "both" },
        ).finished.then(
          () => e.remove(),
          () => e.remove(),
        );
      }
    animatePan(1050, ms => drawPan({ drop: yourPizza.tops[k] ? k : 0, ms }));
  }
  const refocus = s => {
    const e = $(s);
    e && e.focus({ preventScroll: true });
  };

  /* ---------- tracker ---------- */
  const SCENES = ["order", "pan", "oven", "box", "door"],
    QUADS = __QUADS__,
    TINT = { pan: "#ffe6cc", oven: "#ffc88e", box: "#ffe9cf" };
  let trackerReady = 0;
  let tracker = { s: 0, at: 0, run: 0, o: { size: 1, sauce: "tomato", cheese: "regular", tops: { pepperoni: "a" } } },
    trackerShown = "";
  const STEP = 6000;
  // The room is filmed; the pizza in it is the one you built, laid into the shot with the camera's own perspective.
  // Lays the flat pizza F down in the scene. Drawn row by row rather than with a 3D style, so every browser puts it in the same place.
  function layInScene(cv, F, q, S) {
    const l = q[3][0],
      r = q[2][0],
      y0 = q[0][1],
      y1 = q[2][1],
      d = Math.min(devicePixelRatio || 1, 2) * 1.09,
      W = Math.max(2, Math.round(S * (r - l) * d)),
      H = Math.max(2, Math.round(S * (y1 - y0) * d)),
      k = (q[1][0] - q[0][0]) / (r - l),
      N = F.width,
      v = t => (N * t) / (k + t * (1 - k)),
      P = x => (x * 100).toFixed(3) + "%";
    Object.assign(cv.style, { left: P(l), top: P(y0), width: P(r - l), height: P(y1 - y0) });
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d");
    c.imageSmoothingQuality = "high";
    for (let y = 0; y < H; y++) {
      const w = (k + ((1 - k) * (y + 0.5)) / H) * W,
        s = v(y / H);
      c.drawImage(F, 0, s, N, v((y + 1) / H) - s, (W - w) / 2, y, w, 1);
    }
  }
  const flatPizza = document.createElement("canvas");
  function drawScenes() {
    const st = $("#stage");
    if (!trackerReady) return;
    if (!st.children.length)
      st.innerHTML = SCENES.map(
        (n, i) =>
          `<div class="sc ${n == "oven" ? "hot" : ""}"><div class="cam"><img src="media/t-${n}.webp" alt="">${QUADS[n] ? "<canvas></canvas>".repeat(n == "oven" ? 2 : 1) : ""}</div>${n == "box" ? '<div class="steam"><i></i><i></i><i></i></div>' : ""}</div>`,
      ).join("");
    [...st.children].forEach((e, i) => {
      const n = SCENES[i];
      e.classList.toggle("on", i == tracker.s);
      if (!QUADS[n]) return;
      const cvs = e.querySelectorAll("canvas"),
        o = tracker.o,
        z = LARGE_R / radiusOf(o);
      cvs.forEach((cv, j) => {
        const raw = n == "pan" || (n == "oven" && !j),
          css = 460;
        cv.classList.toggle("bake", j == 1);
        const [c] = fitCanvas(flatPizza, css, 2 * LARGE_R),
          px = flatPizza.width / (2 * LARGE_R);
        c.save();
        c.beginPath();
        c.arc(0, 0, LARGE_R * 0.984, 0, 7);
        c.clip();
        c.scale(z, z);
        const ok = drawPizza(c, o, px * z, drawScenes, { raw });
        c.scale(1 / z, 1 / z);
        c.globalCompositeOperation = "multiply";
        c.fillStyle = TINT[n];
        c.fillRect(-LARGE_R, -LARGE_R, 2 * LARGE_R, 2 * LARGE_R);
        const g = c.createLinearGradient(0, -LARGE_R, 0, LARGE_R);
        g.addColorStop(0, n == "oven" ? "#fff" : "#d8c4b4");
        g.addColorStop(0.6, "#fff");
        g.addColorStop(1, n == "oven" ? "#e0a878" : "#efe0d0");
        c.fillStyle = g;
        c.fillRect(-LARGE_R, -LARGE_R, 2 * LARGE_R, 2 * LARGE_R);
        if (n == "box") {
          c.globalCompositeOperation = "source-over";
          c.strokeStyle = "#4a1f0899";
          c.lineWidth = 2.6;
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 4 + 0.2;
            c.beginPath();
            c.moveTo(-LARGE_R * 0.98 * Math.cos(a), -LARGE_R * 0.98 * Math.sin(a));
            c.lineTo(LARGE_R * 0.98 * Math.cos(a), LARGE_R * 0.98 * Math.sin(a));
            c.stroke();
          }
        }
        c.restore();
        if (ok) layInScene(cv, flatPizza, QUADS[n], st.clientWidth);
      });
    });
  }
  function drawTracker() {
    const s = tracker.s,
      k = s + state.lang + state.mode + state.loc + tracker.run;
    const el = $("#steps");
    if (!el.children.length) el.innerHTML = "<li></li>".repeat(5);
    [...el.children].forEach((li, i) => {
      li.className = i < s || s == 4 ? "done" : "";
      li.style.setProperty(
        "--p",
        i < s || s == 4
          ? "100%"
          : i == s && tracker.run
            ? Math.min(100, ((Date.now() - tracker.at) / STEP) * 100) + "%"
            : "0%",
      );
    });
    if (k != trackerShown) {
      trackerShown = k;
      drawScenes();
      const w = s < 4 ? t("st")[s] : t(state.mode == "delivery" ? "dDone" : "pDone");
      $("#stage").dataset.s = s;
      $("#stage").setAttribute("aria-label", w[0] + " " + describe(tracker.o));
      $("#now").textContent = w[0];
      $("#nowp").textContent = w[1].replace("{0}", s == 4 ? KITCHENS[state.loc].a : KITCHENS[state.loc].n);
      $("#tRun").textContent = t(tracker.run || s ? "tre" : "trun");
      $("#tNext").disabled = s == 4;
    }
  }
  function trackerTo(s, run = tracker.run) {
    tracker.s = Math.min(4, s);
    tracker.at = Date.now();
    tracker.run = tracker.s == 4 ? 0 : run;
    trackerShown = "";
    drawTracker();
  }
  setInterval(() => {
    if (!tracker.run) return;
    Date.now() - tracker.at >= STEP ? trackerTo(tracker.s + 1) : drawTracker();
  }, 400);

  /* ---------- hours ---------- */
  const isHoliday = (y, m, d, w) => {
    const k = m * 100 + d;
    if ([101, 704, 1224, 1225, 1231].includes(k) || (m == 11 && w == 4 && d > 21 && d < 29)) return true;
    const a = y % 19,
      b = Math.floor(y / 100),
      c = y % 100,
      h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30,
      l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7,
      n = Math.floor((a + 11 * h + 22 * l) / 451),
      q = h + l - 7 * n + 114;
    return m == Math.floor(q / 31) && d == (q % 31) + 1; /* Easter */
  };
  const nowInMassachusetts = () =>
    Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      })
        .formatToParts(new Date())
        .map(x => [x.type, +x.value]),
    );
  // the plan for one day at one kitchen: [opens, closes], 0 closed, null not known
  function dayPlan(n, i, loc = state.loc) {
    const u = new Date(Date.UTC(n.year, n.month - 1, n.day + i)),
      y = u.getUTCFullYear(),
      m = u.getUTCMonth() + 1,
      d = u.getUTCDate(),
      w = u.getUTCDay(),
      s = SPECIAL_DAYS[u.toISOString().slice(0, 10)];
    return { u, h: s && loc in s ? s[loc] : isHoliday(y, m, d, w) ? null : HOURS[w], own: !!(s && loc in s) };
  }
  const capital = x => x[0].toUpperCase() + x.slice(1),
    hourText = x => (state.lang == "pt" ? x + "h" : (x % 12 || 12) + (x < 12 ? " AM" : " PM")),
    dayName = (u, o) =>
      new Intl.DateTimeFormat(state.lang == "pt" ? "pt-BR" : "en-US", { timeZone: "UTC", ...o }).format(u);
  function drawHours() {
    const n = nowInMassachusetts(),
      h = n.hour + n.minute / 60,
      T0 = dayPlan(n, 0).h,
      on = !!T0 && h >= T0[0] && h < T0[1];
    let w = "";
    if (T0 === null) w = t("holi");
    else if (on) w = t("until", hourText(T0[1]));
    else
      for (let i = T0 && h < T0[0] ? 0 : 1; i < 9; i++) {
        const g = dayPlan(n, i);
        if (g.h === null) {
          w = t("holiNext");
          break;
        }
        if (g.h) {
          w = i
            ? t("opensOn", i == 1 ? t("tomo") : dayName(g.u, { weekday: "long" }), hourText(g.h[0]))
            : t("opens", t("today", hourText(g.h[0])));
          break;
        }
      }
    $("#neon").classList.toggle("on", on);
    $("#neon").textContent = t(T0 === null ? "nCall" : on ? "nOpen" : "nClosed");
    $("#until").textContent = w;
    $("#status").textContent = KITCHENS[state.loc].a;
    const L = Object.keys(KITCHENS)
      .map(k => {
        const D = [];
        for (let i = 0; i < 8; i++) {
          const g = dayPlan(n, i, k);
          if (g.own)
            D.push(
              capital(dayName(g.u, { weekday: "long", month: "long", day: "numeric" })) +
                ": " +
                (g.h
                  ? state.lang == "pt"
                    ? hourText(g.h[0]) + " às " + hourText(g.h[1])
                    : hourText(g.h[0]) + " to " + hourText(g.h[1])
                  : t("shut")),
            );
        }
        return D.length ? `<b>${esc(t("week", KITCHENS[k].n))}</b> <br>${D.map(esc).join("<br>")}` : "";
      })
      .filter(Boolean);
    $("#own").innerHTML = L.map(x => `<span>${x}</span>`).join("");
    $("#own").hidden = !L.length;
  }

  /* ---------- draw everything ---------- */
  function drawAll() {
    document.documentElement.lang = state.lang == "pt" ? "pt-BR" : "en";
    $$("[data-t]").forEach(e => (e.textContent = t(e.dataset.t)));
    $$("[data-ta]").forEach(e => e.setAttribute("aria-label", t(e.dataset.ta)));
    $$("[data-tp]").forEach(e => (e.placeholder = t(e.dataset.tp)));
    for (const k of ["lang", "loc", "mode"])
      $$(`[data-${k}]`).forEach(b => b.setAttribute("aria-pressed", b.dataset[k] == state[k]));
    const BL = [
      ["Pizza", "Chicken Catupiry"],
      ["Pizza", "Portuguesa"],
      ["Calzone", "Picanha"],
      ["Platters", "Frango Passarinho"],
      ["Sides", "Meat Pastel"],
      ["Drinks", "Guarana"],
    ];
    $("#brList").innerHTML = BL.map(([c, n]) => {
      const i = findDish(c, n),
        m = MENU[i];
      return `<li><div><b>${esc(n.replace("Guarana", "Guaraná"))}${c == "Calzone" ? " calzone" : c == "Pizza" ? " pizza" : ""}</b>${c == "Pizza" ? `<p>${esc(m[3])}</p>` : ""}</div><span>${pricesOf(m).length > 1 ? esc(t("from", usd(Math.min(...pricesOf(m).map(x => x[1]))))) : usd(pricesOf(m)[0][1])}</span><button class="add" data-add="${i}" aria-label="${esc(t("addbag") + ": " + n)}">+</button></li>`;
    }).join("");
    const FV = [
      ["Pizza", "California", "p1"],
      ["Salads", "Chicken Caesar", "p2"],
      ["Platters", "Chicken Tenders", "p4"],
      ["Salads", "Antipasto", "p3"],
    ];
    FV.forEach(([c, n], j) => {
      const m = MENU[findDish(c, n)],
        p = pricesOf(m),
        li = $$(".fav li")[j];
      li.querySelector("b").textContent = n;
      li.querySelector("span").textContent = p.length > 1 ? t("from", usd(p[0][1])) : usd(p[0][1]);
      const b = li.querySelector("button");
      b.dataset.add = findDish(c, n);
      b.setAttribute("aria-label", t("addbag") + ": " + n);
    });
    const CMP = [
        ["Grilled Beef Brazilian", 29.99, 24.99],
        ["Chicken & Broccoli Alfredo", 19.98, 17.99],
      ],
      tot = c => CMP.reduce((a, x) => a + x[c], 0);
    $("#bars").innerHTML = [
      ["app", 1],
      ["us", 2],
    ]
      .map(
        ([k, c]) =>
          `<div class="slip rise ${k}"><h3>${esc(t(k))}</h3><ul>${CMP.map(x => `<li><span>${esc(x[0])}</span><b>${usd(x[c])}</b></li>`).join("")}</ul><p class="sumr"><span>${esc(t("two"))}</span><b>${usd(tot(c))}</b></p></div>`,
      )
      .join("");
    $("#save").textContent = t("save", usd(tot(1) - tot(2)));
    $("#pl").innerHTML = Object.entries(KITCHENS)
      .map(
        ([k, l]) =>
          `<div class="place"><h3>${l.n}</h3><p>${l.a.replace(", ", "<br>").replace("MA ", "MA&nbsp;")}</p><a class="big" href="tel:+1${l.p.replace(/-/g, "")}">${l.p}</a><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Classic Pizza " + l.a)}" aria-label="${esc(t("dir") + ": " + l.n)}">${esc(t("dir"))}</a></div>`,
      )
      .join("");
    $("#hrs").setAttribute("aria-label", t("hrs"));
    $("#hrs").innerHTML = (
      state.lang == "pt"
        ? ["11h às 22h", "10h às 22h", "10h às 23h"]
        : ["11 AM to 10 PM", "10 AM to 10 PM", "10 AM to 11 PM"]
    )
      .map((h, i) => `<div><dt>${t(["sun", "mt", "fs"][i])}</dt><dd>${h}</dd></div>`)
      .join("");
    $("#mine").href = KITCHENS[state.loc].o.replace("intro", "account/my-orders");
    $("#topfine").textContent = t("topfine", KITCHENS[state.loc].n);
    $("#foot").textContent = t(LIVE ? "footLive" : "foot", new Date().getFullYear());
    $("#mouseAdd").textContent = t("addbag") + " · " + usd(pricesOf(MENU[findDish("Desserts", "Mouse Cake")])[0][1]);
    drawMenu();
    drawBuilder();
    drawBag();
    drawTracker();
    drawHours();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("button,a");
    if (!b) return;
    const d = b.dataset;
    if (d.lang || d.loc || d.mode) {
      for (const k of ["lang", "loc", "mode"]) if (d[k]) state[k] = d[k];
      save();
      drawAll();
    } else if (d.tab) {
      tab = d.tab;
      showAll = false;
      $("#q").value = "";
      drawMenu();
      listTop();
      refocus(`[data-tab="${tab}"]`);
      const x = $(`[data-tab="${tab}"]`),
        P = x.parentNode;
      P.scrollTo({
        left: x.offsetLeft - P.offsetLeft - (P.clientWidth - x.offsetWidth) / 2,
        behavior: still.matches ? "instant" : "smooth",
      });
    } else if (d.add) openDish(+d.add);
    else if (d.quick) {
      const m = MENU[+d.quick];
      addToBag({ i: [m[0], m[1], m[2]], z: pricesOf(m)[0][0], note: "" });
      $("#bag .x").focus();
    } else if (d.b) {
      const [k, v] = d.b.split(",");
      const was = yourPizza.size;
      yourPizza[k] = k == "size" ? +v : v;
      const z = yourPizza.size != was;
      drawBuilder(z);
      if (z) animateSize(was);
      refocus(`[data-b="${d.b}"]`);
    } else if (d.top) {
      const add = !yourPizza.tops[d.top];
      add ? (yourPizza.tops[d.top] = "a") : delete yourPizza.tops[d.top];
      const box = b.querySelector(".ic").getBoundingClientRect();
      drawBuilder(add);
      if (add) animateTopping(d.top, box);
      refocus(`[data-top="${d.top}"]`);
    } else if (d.half) {
      const [k, h] = d.half.split(",");
      yourPizza.tops[k] = h;
      panRun++;
      drawBuilder();
      refocus(`[data-half="${d.half}"]`);
    } else if (d.q) {
      const [i, n] = d.q.split(",").map(Number),
        x = state.bag[i];
      x.q += n;
      if (x.q < 1) state.bag.splice(i, 1);
      else x.q = Math.min(x.q, 50);
      save();
      drawBag();
      refocus(`[data-q="${d.q}"]`);
    } else if (b.id == "more") {
      const n = $$("#items .item").length;
      showAll = true;
      drawMenu();
      $$("#items .add")[n].focus({ preventScroll: true });
    } else if (b.id == "tRun") {
      tracker.o = structuredClone(yourPizza);
      trackerTo(0, Date.now());
    }
    if ("close" in d) b.closest("dialog").close();
  });
  $$("dialog").forEach(d =>
    d.addEventListener("click", e => {
      if (e.target == d) {
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
      }
    }),
  );
  const bagShadow = () => {
    const l = $("#bagL");
    $("#bagF").classList.toggle("under", l.scrollHeight - l.scrollTop - l.clientHeight > 12);
  };
  $("#bagL").addEventListener("scroll", bagShadow, { passive: true });
  $("#bagL").addEventListener("load", bagShadow, true);
  new ResizeObserver(bagShadow).observe($("#bagL"));
  $("#openBag").onclick = () => {
    $("#bag").showModal();
    $("#bagL").scrollTop = 0;
    bagShadow();
  };
  $("#q").oninput = () => {
    drawMenu();
    listTop();
  };
  $("#bAdd").onclick = () => {
    addToBag({ b: structuredClone(yourPizza) });
    toast(t("added", t("byo")));
  };
  $("#brAll").onclick = () => {
    tab = "Brazilian";
    showAll = true;
    $("#q").value = "";
    drawMenu();
    $("#menu").scrollIntoView();
  };
  $("#mouseAdd").onclick = () => {
    addToBag({ i: ["Desserts", "Desserts", "Mouse Cake"], z: "", note: "" });
    toast(t("added", "Mouse Cake"));
  };
  $("#tNext").onclick = () => trackerTo(tracker.s + 1, tracker.run);
  drawAll();
  setInterval(drawHours, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) drawHours();
  }); // a phone that was asleep
  let resizeTimer,
    lastWidth = innerWidth;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      drawPan();
      drawBrazilianPizza();
      trackerShown = "";
      drawTracker();
      if (lastWidth != innerWidth) {
        lastWidth = innerWidth;
        drawMenu();
      }
    }, 120);
  });
  document.fonts?.ready.then(() => drawPan());
  // a Chicken Catupiry pizza, leaning on the yellow wall
  function drawBrazilianPizza() {
    const cv = $("#brPie"),
      [c, px] = fitCanvas(cv, cv.clientWidth || 300);
    c.save();
    c.shadowColor = "#5a2a00b0";
    c.shadowBlur = 22 * px;
    c.shadowOffsetY = 12 * px;
    c.fillStyle = "#1a1412";
    c.beginPath();
    c.arc(0, 0, LARGE_R * 1.07, 0, 7);
    c.fill();
    c.restore();
    drawPizza(
      c,
      { size: 1, sauce: "tomato", cheese: "regular", tops: { chicken: "a", catupiry: "a" } },
      px,
      drawBrazilianPizza,
    );
  }

  /* ---------- the room moves with you ---------- */
  {
    const near = (els, f, m) => {
      const o = new IntersectionObserver(
        L =>
          L.forEach(e => {
            if (e.isIntersecting) {
              o.unobserve(e.target);
              f(e.target);
            }
          }),
        { rootMargin: m },
      );
      els.forEach(e => o.observe(e));
    };
    // links inside the page scroll there without leaving "#menu" in the address, so a refresh or a shared link always starts at the top
    document.addEventListener("click", e => {
      const l = e.target.closest && e.target.closest('a[href^="#"]');
      if (!l || l.dataset.intro != null || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const s = document.querySelector(l.getAttribute("href"));
      if (!s) return;
      e.preventDefault();
      s.scrollIntoView();
      if (!s.hasAttribute("tabindex")) {
        s.tabIndex = -1;
        s.style.outline = "none";
      }
      s.focus({ preventScroll: true });
    });
    miniPizzas.onload = miniToppings.onload = () => {
      pictureVersion++;
      drawPan();
      drawBrazilianPizza();
      if (trackerReady) {
        trackerShown = "";
        drawTracker();
      }
    };
    begin(() => {
      getPicture(baseFile(yourPizza), again);
      getPicture(baseFile({ ...yourPizza, size: 1 - yourPizza.size }));
      toppingSheet(again);
      near($$(".fav,.story"), e => e.querySelectorAll("img").forEach(i => (i.loading = "eager")), "500px 0px");
      near($$(".tx"), e => e.classList.add("in"), "1100px 0px");
      near(
        [$("#build")],
        () => {
          document.documentElement.classList.add("rdy");
          drawPan();
        },
        "900px 0px",
      );
      near([$("#brasil")], drawBrazilianPizza, "900px 0px");
      near(
        [$("#track")],
        () => {
          trackerReady = 1;
          drawScenes();
        },
        "900px 0px",
      );
    });
    // loose toppings, tumbling down onto the counter
    const F = phone.matches
      ? [
          ["pepperoni", 97, -150, 0.62, 86],
          ["mushroom", 82, -90, 0.44, 70],
          ["golive", 91, -20, 0.72, 44],
          ["pepper", 99, 30, 0.8, 64],
          ["corn", 73, -60, 0.3, 42],
        ]
      : [
          ["pepperoni", 97, -160, 1.1, 120],
          ["mushroom", 55, -170, 0.66, 104],
          ["tomato", 79, -90, 0.52, 112],
          ["golive", 66, -40, 0.62, 66],
          ["pepper", 90, -120, 0.82, 104],
          ["broccoli", 47, -150, 0.42, 88],
          ["corn", 72, -10, 0.36, 64],
        ];
    $("#fall").innerHTML = F.map(
      ([k, x, y, v, z], i) =>
        `<i class="ic" data-fall="${v}" style="left:${x}%;top:${y}px;width:${z}px;height:${z}px;margin-left:${-z / 2}px;background-position:${(i % 3) * 50}% ${(TOPPING_NAMES.indexOf(k) / (TOPPING_NAMES.length - 1)) * 100}%"></i>`,
    ).join("");
    // the mouse turns to look at you
    const N = 22,
      mc = $("#mcv"),
      mx = mc.getContext("2d");
    let mf = -1,
      ms = 0;
    const mouse = p => {
      if (!ms) return;
      const f = Math.round(Math.max(0, Math.min(1, p)) * (N - 1));
      if (f == mf) return;
      let i = getPicture(`m${f}.webp`, () => {
        mf = -1;
        still.matches ? mouse(p) : kick2();
      });
      for (let d = 1; !i && mf < 0 && d < N; d++)
        i = pictures[`m${f - d}.webp`]?.el || pictures[`m${f + d}.webp`]?.el || null;
      if (!i) return;
      if (mc.width != i.naturalWidth) {
        mc.width = i.naturalWidth;
        mc.height = i.naturalHeight;
      }
      mx.drawImage(i, 0, 0);
      mf = f;
    };
    near(
      [$("#mouse")],
      () => {
        ms = 1;
        if (still.matches) mouse(0.8);
        else {
          for (let i = 0; i < N; i++) getPicture(`m${i}.webp`);
          mouse(0);
          kick2();
        }
      },
      "1000px 0px",
    );
    var kick2 = () => {};
    if (!still.matches) {
      const Q = [];
      const add = (el, sec, f) => {
        Q.push({ el, sec, f, p: null, on: 0 });
      };
      $$("[data-y]").forEach(e => {
        const d = +e.dataset.y,
          z = +(e.dataset.z || 0);
        add(
          e,
          e.closest(".sec"),
          p =>
            (e.style.transform =
              `translate3d(0,${((p - 0.5) * d * 2).toFixed(1)}px,0)` + (z ? ` scale(${(1 + z * p).toFixed(4)})` : "")),
        );
      });
      $$("[data-r]").forEach(e =>
        add(e, e.closest(".sec"), p => (e.style.transform = `rotate(${((p - 0.5) * e.dataset.r).toFixed(2)}deg)`)),
      );
      $$("[data-on]").forEach(e =>
        add(
          e,
          e.closest(".sec"),
          p => (e.style.opacity = (0.45 + 0.55 * Math.min(1, Math.max(0, (p - 0.12) / 0.3))).toFixed(3)),
        ),
      );
      // each topping lands just above the words under it, and is only seen once it is fully on the counter
      let land = [];
      const floor = () => {
        const o = $("#fall").getBoundingClientRect(),
          L = [];
        for (const e of [$("#build h2"), $("#build .lead")]) {
          const r = document.createRange();
          r.selectNodeContents(e);
          L.push(...r.getClientRects());
        }
        const T = $("#build .line").getBoundingClientRect().top - o.top;
        land = F.map(([, x, , , z], i) => {
          const c = o.left + (o.width * x) / 100;
          return Math.min(
            T - z * 0.94 - (i % 3) * 9,
            ...L.filter(l => l.right > c - z / 2 - 8 && l.left < c + z / 2 + 8).map(l => l.top - o.top - z - 6),
          );
        });
        kick2();
      };
      $$("[data-fall]").forEach((e, i) => {
        const v = +e.dataset.fall,
          y0 = F[i][2],
          z = F[i][4];
        add(e, $("#build"), (p, d) => {
          const q = Math.max(-0.2, Math.min(1, d / innerHeight)),
            y = Math.min(y0 + q * v * 300, land[i] ?? 1e4);
          e.style.transform = `translate3d(0,${(y - y0).toFixed(1)}px,0) rotate(${(q * (i % 2 ? -1 : 1) * 220 * v + i * 40).toFixed(1)}deg)`;
          e.style.opacity = Math.max(0, Math.min(1, (y - 4) / (z * 0.3))).toFixed(2);
        });
      });
      const ro = new ResizeObserver(floor);
      ro.observe($("#build h2"));
      ro.observe($("#build .lead"));
      document.fonts?.ready.then(floor);
      new MutationObserver(floor).observe($("#build h2"), { childList: true, characterData: true, subtree: true });
      $$(".fav img,.story img").forEach(e =>
        add(e, e.closest(".sec"), p => (e.style.transform = `translate3d(0,${((p - 0.5) * -12).toFixed(2)}%,0)`)),
      );
      add($("#mouse"), $("#mouse"), p => mouse((p - 0.2) / 0.5));
      const vis = new Set(),
        io = new IntersectionObserver(
          L => {
            L.forEach(e => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)));
            kick2();
          },
          { rootMargin: "160px 0px" },
        );
      new Set(Q.map(q => q.sec)).forEach(e => io.observe(e));
      let raf = 0;
      const tick = () => {
        raf = 0;
        const H = innerHeight,
          G = new Map();
        let go = 0;
        for (const q of Q) {
          if (!vis.has(q.sec)) continue;
          let g = G.get(q.sec);
          if (!g) {
            const b = q.sec.getBoundingClientRect();
            G.set(q.sec, (g = [(H - b.top) / (H + b.height), H - b.top]));
          }
          if (q.p == null) {
            q.p = g[0];
            q.d = g[1];
          }
          const dp = g[0] - q.p,
            dd = g[1] - q.d;
          q.p += dp * 0.16;
          q.d += dd * 0.16;
          if (Math.abs(dd) > 0.4) go = 1;
          else {
            q.p = g[0];
            q.d = g[1];
          }
          q.f(q.p, q.d);
        }
        if (go) kick2();
      };
      kick2 = () => {
        raf ||= requestAnimationFrame(tick);
      };
      addEventListener("scroll", kick2, { passive: true });
      addEventListener("resize", kick2);
      kick2();
      const rv = new IntersectionObserver(
        L =>
          L.forEach(e => {
            if (e.isIntersecting)
              for (const s of e.target.parentElement?.children || [])
                if (s.classList.contains("wait")) {
                  s.classList.remove("wait");
                  rv.unobserve(s);
                }
          }),
        { rootMargin: "0px 0px 9% 0px" },
      );
      $$(".fav li,.story figure,.quotes blockquote,.board,.slip,.place").forEach((e, i) => {
        e.classList.add("rise");
        if (e.getBoundingClientRect().top > innerHeight) {
          e.classList.add("wait");
          e.style.transitionDelay = (i % 4) * 50 + "ms";
          rv.observe(e);
        }
      });
    }
  }

  /* ---------- the cheese pull ---------- */
  {
    const cv = $("#cv"),
      x = cv.getContext("2d"),
      hero = $("#hero"),
      grab = $("#grab"),
      hint = $("#hint");
    // The pizza, the bare pan, the slice and the pulled cheese are pictures made for each other (v2/render/hero). All lengths are in pizza radii.
    const DIR = 2.62, // which way the slice goes
      HALF = 0.4, // half the slice's angle
      FRAME = 440 / 1024, // the pizza's radius in the picture of the whole pan, as a part of its width
      // The other six pictures lie side by side in one file. l: how far the slice was out, m: how far along the pull the
      // picture's middle lies, o: how much it shows to every side of that point
      PICTURES = [
        { m: 0.8, o: 0.86 }, // the bare pan where the slice was
        { m: 0.8, o: 0.86 }, // the slice
        { l: 0.9, m: 0.92, o: 1 }, // torn ends of cheese
        { l: 0.25, m: 0.8, o: 0.86 }, // the cheese, from near to far
        { l: 0.56, m: 0.8, o: 0.86 },
        { l: 0.9, m: 0.92, o: 1 },
      ],
      ux = Math.cos(DIR),
      uy = Math.sin(DIR);
    let W,
      H,
      R,
      cx,
      cy,
      dpr,
      pie,
      slice,
      cheese = null,
      vis = true,
      raf = 0,
      last = 0,
      won = false;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let L = 0,
      V = 0,
      side = 0,
      sideV = 0,
      goal = 0.56,
      drag = null;
    window.cpHero = {
      at: () => ({ cx, cy, R }),
      go() {
        last = performance.now();
        kick();
      },
    };
    const img = new Image();
    // The cheese on either side of the slice lets go on its own: first one, then the other
    // nx, ny: along this, the way from the cut edge of the pizza to the cut edge of the slice is measured
    const strings = [1, -1].map(half => ({
      half,
      nx: ux + (uy * half) / Math.tan(HALF),
      ny: uy - (ux * half) / Math.tan(HALF),
      limit: 0,
      cut: 0,
    }));
    const farthest = () => (W > 860 ? 1.05 : 0.8);
    const wedge = c => {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, R * 1.02, DIR - HALF, DIR + HALF);
      c.closePath();
    };
    const wholePizza = c => {
      const n = R / FRAME;
      c.drawImage(photos ? photos[0] : img, -n / 2, -n / 2, n, n);
    };
    // A smaller picture of the whole pizza is part of the page. The large one and the cheese follow once the opening film has arrived.
    let photos = null;
    async function fetchPhotos() {
      const both = ["hero.webp", "pull.webp"].map(n => getPicture(n, fetchPhotos));
      if (photos || !both.every(Boolean)) return;
      await Promise.all(both.map(i => i.decode && i.decode().catch(() => {})));
      photos = both;
      prep();
    }
    begin(fetchPhotos);
    function prep() {
      const w = hero.clientWidth,
        h = hero.clientHeight;
      if (!w || !img.complete) return;
      W = w;
      H = h;
      dpr = Math.min(devicePixelRatio || 1, W > 860 ? 2 : 3);
      cv.width = W * dpr;
      cv.height = H * dpr;
      if (W > 860) {
        R = Math.min(W * 0.245, H * 0.42);
        cx = W * 0.735;
        cy = H * 0.47;
      } else {
        R = Math.min(W * 0.4, 200);
        cx = W * 0.62;
        cy = H - R - 46;
      }
      strings[0].limit = farthest() * 0.88;
      strings[1].limit = farthest() * 0.95;
      // a small drawing of its own: x, y is its middle and o its half width, seen from the middle of the pizza
      const layer = (x, y, o, paint) => {
        const c = document.createElement("canvas"),
          k = c.getContext("2d");
        c.width = c.height = Math.ceil(2 * o * dpr);
        k.scale(dpr, dpr);
        k.translate(o - x, o - y);
        paint(k);
        return { c, x: x - o, y: y - o, n: c.width / dpr };
      };
      const sheet = photos && photos[1],
        z = sheet && sheet.naturalWidth / 3,
        piece = (k, i) => {
          const { m, o } = PICTURES[i];
          k.drawImage(
            sheet,
            (i % 3) * z,
            i < 3 ? 0 : z,
            z,
            z,
            (ux * m - o) * R,
            (uy * m - o) * R,
            2 * o * R,
            2 * o * R,
          );
        };
      pie = layer(0, 0, R * 1.25, k => {
        k.save();
        k.shadowColor = "#0009";
        k.shadowBlur = R * 0.12 * dpr;
        k.shadowOffsetY = R * 0.07 * dpr;
        k.fillStyle = "#1d1a19";
        k.beginPath();
        k.arc(0, 0, R * 1.09, 0, 7);
        k.fill();
        k.restore();
        k.save();
        k.beginPath();
        k.arc(0, 0, R * 1.097, 0, 7);
        k.clip();
        wholePizza(k);
        k.restore();
        if (sheet) piece(k, 0);
      });
      cheese = null;
      if (sheet) {
        slice = layer(ux * R * 0.55, uy * R * 0.55, R * 0.8, k => {
          k.shadowColor = "#000a";
          k.shadowBlur = R * 0.09 * dpr;
          k.shadowOffsetX = R * 0.03 * dpr;
          k.shadowOffsetY = R * 0.07 * dpr;
          piece(k, 1);
        });
        // end: only what hangs from the pizza (0) or from the slice (1), fading out towards the other side
        const strung = (i, end) => {
          const { l, m, o } = PICTURES[i];
          return {
            l,
            ...layer(ux * m * R, uy * m * R, o * R, k => {
              piece(k, i);
              if (end == null) return;
              k.globalCompositeOperation = "destination-in";
              const fade = document.createElement("canvas"),
                q = fade.getContext("2d");
              fade.width = fade.height = k.canvas.width;
              q.setTransform(k.getTransform());
              for (const { half, nx, ny } of strings) {
                const s = (l * R) / (nx * nx + ny * ny),
                  g = q.createLinearGradient(...[0.35, 0.65].flatMap(t => [nx * s * t, ny * s * t]));
                g.addColorStop(end ? 0 : 1, "#0000");
                g.addColorStop(end ? 1 : 0, "#000");
                q.save();
                sideOf(q, half);
                q.fillStyle = g;
                q.fillRect(-3 * R, -3 * R, 6 * R, 6 * R);
                q.restore();
              }
              k.setTransform(1, 0, 0, 1, 0, 0);
              k.drawImage(fade, 0, 0);
            }),
          };
        };
        cheese = {
          whole: [3, 4, 5].map(i => strung(i)),
          ends: [strung(5, 0), strung(5, 1)],
          torn: [strung(2, 0), strung(2, 1)],
        };
      }
      place();
      draw();
      kick();
    }
    // keeps to one side of the middle of the slice: half is 1 or -1
    function sideOf(c, half) {
      const f = R * 3,
        e = 0.7 / dpr,
        vx = -uy * half,
        vy = ux * half;
      c.beginPath();
      c.moveTo(-ux * f - vx * e, -uy * f - vy * e);
      c.lineTo(ux * f - vx * e, uy * f - vy * e);
      c.lineTo(ux * f + vx * f, uy * f + vy * f);
      c.lineTo(-ux * f + vx * f, -uy * f + vy * f);
      c.clip();
    }
    function place() {
      const d = cheese ? R * L : 0,
        mx = cx + ux * (R * 0.62 + d),
        my = cy + uy * (R * 0.62 + d) + side * R,
        z = R * 0.72,
        half = hint.offsetWidth / 2;
      // nothing to pull until the pictures of the slice and the cheese are here
      hint.style.visibility = cheese ? "" : "hidden";
      grab.style.cssText = `left:${mx - z / 2}px;top:${my - z / 2}px;width:${z}px;height:${z}px;visibility:${cheese ? "visible" : "hidden"}`;
      hint.style.left = Math.max(half + 10, cx + ux * (R * 1.0 + d)) + "px";
      hint.style.top = Math.min(H - 44, cy + uy * (R * 1.0 + d) + side * R + R * 0.24) + "px";
    }
    // Draws one side of a picture of the cheese so that both its ends stay on the cut edges when the slice is at dx, dy.
    // Every string runs along the pull, so stretching the picture in that direction is exactly what the cheese does.
    function stretch(p, { half, nx, ny }, dx, dy, tx, ty, alpha) {
      if (alpha <= 0) return;
      const mx = dx / R / p.l - ux,
        my = dy / R / p.l - uy;
      x.save();
      x.globalAlpha = alpha;
      x.transform(1 + mx * nx, my * nx, mx * ny, 1 + my * ny, tx, ty);
      sideOf(x, half);
      x.drawImage(p.c, p.x, p.y, p.n, p.n);
      x.restore();
    }
    const ease = (a, b, v) => {
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    function draw() {
      if (!pie) return;
      const ox = ux * R * L,
        oy = uy * R * L + side * R;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      x.save();
      x.translate(cx, cy);
      x.drawImage(pie.c, pie.x, pie.y, pie.n, pie.n);
      if (cheese) {
        x.drawImage(slice.c, slice.x + ox, slice.y + oy, slice.n, slice.n);
        const show = ease(0.01, 0.06, L),
          mid = ease(0.37, 0.42, L),
          far = ease(0.71, 0.77, L),
          // the three pictures of the cheese melt into one another
          seen = [2 * (1 - mid), Math.min(2 * mid, 2 * (1 - far)), 2 * far].map(a => show * Math.min(1, a));
        for (const q of strings) {
          if (!q.cut) {
            cheese.whole.forEach((p, i) => stretch(p, q, ox, oy, 0, 0, seen[i]));
            continue;
          }
          // it snaps: both ends spring back, and what is left hangs from the cut edges
          const left = 1 - 0.75 * (1 - (1 - q.cut) ** 3),
            [a, b] = cheese.ends,
            gone = 1 - ease(0.25, 0.7, q.cut);
          stretch(a, q, ox * left, oy * left, 0, 0, gone);
          stretch(b, q, ox * left, oy * left, ox * (1 - left), oy * (1 - left), gone);
          const [c, d] = cheese.torn,
            k = c.l * Math.min(1, L / 0.5) * R,
            hang = show * ease(0.1, 0.55, q.cut);
          stretch(c, q, ux * k, uy * k, 0, 0, hang);
          stretch(d, q, ux * k, uy * k, ox - ux * k, oy - uy * k, hang);
        }
        // home again: the cuts close
        if (L < 0.03) {
          x.globalAlpha = 1 - L / 0.03;
          x.save();
          wedge(x);
          x.clip();
          wholePizza(x);
          x.restore();
          x.globalAlpha = 1;
        }
      }
      x.restore();
    }
    const puff = document.createElement("canvas");
    puff.width = puff.height = 128;
    {
      const k = puff.getContext("2d"),
        g = k.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "#fff6");
      g.addColorStop(0.5, "#fff2");
      g.addColorStop(1, "#fff0");
      k.fillStyle = g;
      k.fillRect(0, 0, 128, 128);
    }
    const steam = [...Array(9)].map((_, i) => ({
      t: i / 9,
      x: rnd() * 1.3 - 0.65,
      y: rnd() * 0.8 - 0.3,
      s: 0.5 + rnd() * 0.5,
      p: rnd() * 6,
    }));
    function vapor(dt) {
      x.save();
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.translate(cx, cy);
      for (const q of steam) {
        q.t += dt * 0.17;
        if (q.t > 1) {
          q.t -= 1;
          q.x = rnd() * 1.3 - 0.65;
        }
        const w = R * q.s * (0.5 + q.t * 0.9),
          a = Math.sin(Math.PI * q.t);
        x.globalAlpha = a * 0.34;
        x.drawImage(
          puff,
          (q.x + Math.sin(q.p + q.t * 5) * 0.09) * R - w / 2,
          (q.y - q.t * 0.95) * R - w * 0.8,
          w,
          w * 1.6,
        );
      }
      x.restore();
    }
    function step(now) {
      raf = 0;
      if (window.cpi) return;
      if (!drag && Math.abs(V) < 0.05 && Math.abs(goal - L) < 0.03 && now - last < 30) return kick();
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      if (drag) {
        V = ((drag.l - L) / dt) * 0.35;
        L += (drag.l - L) * Math.min(1, dt * 22);
        side += (drag.s - side) * Math.min(1, dt * 18);
      } else {
        const g = cheese ? goal + Math.sin(now / 1300) * 0.012 : 0;
        V += ((g - L) * 26 - V * 7.5) * dt;
        L += V * dt;
        sideV += (-side * 60 - sideV * 8) * dt;
        side += sideV * dt;
      }
      L = Math.max(0, L);
      for (const q of strings) {
        const l = Math.hypot(L, side);
        if (!q.cut && l > q.limit) q.cut = 0.001;
        if (q.cut) q.cut = l < 0.05 ? 0 : Math.min(1, q.cut + dt * 3.2);
      }
      if (!won && strings.every(q => q.cut)) {
        won = true;
        hint.textContent = t("won");
        hint.dataset.t = "won";
      }
      place();
      draw();
      vapor(dt);
      kick();
    }
    function kick() {
      if (!raf && vis && !still.matches && pie && !document.hidden) raf = requestAnimationFrame(step);
    }
    function settle() {
      for (const q of strings) q.cut = L > q.limit ? 1 : 0;
      place();
      draw();
    }
    grab.addEventListener("pointerdown", e => {
      grab.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, l0: L, s0: side, l: L, s: side };
    });
    grab.addEventListener("pointermove", e => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / R,
        dy = (e.clientY - drag.y) / R,
        p = dx * ux + dy * uy,
        max = cheese ? farthest() : 0;
      drag.l = Math.max(0, Math.min(max, drag.l0 + p));
      drag.s = Math.max(-0.22, Math.min(0.22, drag.s0 + (dy - p * uy)));
      if (still.matches) {
        L = drag.l;
        side = drag.s;
        settle();
      }
    });
    // The slice sits in the middle of a phone screen, where thumbs scroll. A swipe up scrolls the page; any other pull is for the slice.
    let t0 = null,
      mine = 0;
    grab.addEventListener(
      "touchstart",
      e => {
        const q = e.touches[0];
        t0 = e.touches.length == 1 ? [q.clientX, q.clientY] : null;
        mine = 0;
      },
      { passive: true },
    );
    grab.addEventListener(
      "touchmove",
      e => {
        if (!t0) return;
        const q = e.touches[0],
          dx = q.clientX - t0[0],
          dy = q.clientY - t0[1];
        if (!mine && Math.hypot(dx, dy) > 3) mine = dy < 0 && -dy > Math.abs(dx) ? -1 : 1;
        if (mine > 0 && e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
    const end = () => {
      drag = null;
      sideV = 0;
      goal = L < 0.12 ? 0 : 0.56;
      if (still.matches) {
        side = 0;
        settle();
      }
    };
    grab.addEventListener("pointerup", end);
    grab.addEventListener("pointercancel", end);
    grab.addEventListener("keydown", e => {
      const k = { ArrowLeft: 0.12, ArrowDown: 0.12, ArrowRight: -0.12, ArrowUp: -0.12 }[e.key];
      if (k) goal = Math.max(0, Math.min(farthest(), goal + k));
      else if (e.key == "Enter" || e.key == " ") goal = goal > 0.2 ? 0 : 0.56;
      else return;
      e.preventDefault();
      if (still.matches) {
        L = goal;
        settle();
      }
    });
    const io = new IntersectionObserver(e => {
      vis = e[0].isIntersecting;
      last = performance.now();
      kick();
    });
    io.observe(hero);
    document.addEventListener("visibilitychange", () => {
      last = performance.now();
      kick();
    });
    let rw = 0;
    const ro = new ResizeObserver(() => {
      const k = hero.clientWidth + "x" + hero.clientHeight;
      if (k != rw) {
        rw = k;
        prep();
      }
    });
    img.onload = () => {
      ro.observe(hero);
      if (still.matches) {
        L = 0.56;
        prep();
        settle();
      }
    };
    img.src = "{{pizza}}";
  }
}
