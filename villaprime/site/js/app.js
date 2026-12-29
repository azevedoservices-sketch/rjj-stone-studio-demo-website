// Villa Prime ao vivo: wires the page together.
import { CHANNELS, COLORS, LOOKS, NIGHTS, VIEWS } from "./looks.js";
import { VIEW_DATA } from "./data.js";
import { MENU } from "./words.js";
import { t, setLang, firstLang, onLang, currentLang, sayDate, sayHour, houseTime, houseToday, addDays, weekday, HOUSE_ZONE } from "./i18n.js";
import { config } from "./store.js";
import { createStage } from "./stage.js";
import { createDesk } from "./desk.js";
import { createSound } from "./sound.js";
import { createBooking } from "./book.js";
import { createVip } from "./vip.js";
import { createPanel } from "./panel.js";

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 860px)");
const upright = matchMedia("(max-aspect-ratio: 2/3)"); // a phone held upright gets the stage rendered upright
const roomy = matchMedia("(min-width: 1320px)"); // wide enough to keep the desk open beside the list of nights

// ---------- small helpers ----------

let toastTimer = 0;
function toast(words) {
  const el = $("toast");
  // an open panel covers the page, so the note goes inside it
  const host = document.querySelector("dialog[open]") || document.body;
  if (el.parentNode !== host) host.append(el);
  el.textContent = words;
  el.classList.add("toast--on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("toast--on");
    el.textContent = "";
  }, 3400);
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// ---------- the opening: no date yet, a date with a countdown, or open ----------

/** What the site shows now. A set date that has passed counts as open. */
function opening() {
  const saved = config();
  let mode = saved.state;
  if (mode === "date" && houseTime(saved.date) <= new Date()) mode = "open";
  return { mode, date: saved.date, hours: saved.hours };
}

let ticking = 0;
function showOpening() {
  const now = opening();
  const status = $("status-text");
  const lede = document.querySelector(".hero__lede");
  clearInterval(ticking);
  if (now.mode === "date") {
    status.textContent = t("status.count", { date: sayDate(now.date) });
    lede.textContent = t("hero.lede.count");
    const target = houseTime(now.date).getTime();
    const two = (n) => String(n).padStart(2, "0");
    const tick = () => {
      const left = Math.max(0, target - Date.now());
      if (!left) {
        showOpening();
        showNights();
        return;
      }
      const seconds = Math.floor(left / 1000);
      $("cd-d").textContent = two(Math.floor(seconds / 86400));
      $("cd-h").textContent = two(Math.floor((seconds % 86400) / 3600));
      $("cd-m").textContent = two(Math.floor((seconds % 3600) / 60));
      $("cd-s").textContent = two(seconds % 60);
    };
    tick();
    ticking = setInterval(tick, 1000);
  } else {
    status.textContent = t(now.mode === "open" ? "status.open" : "status.tba");
    lede.textContent = t(now.mode === "open" ? "hero.lede.open" : "hero.lede");
  }
  $("countdown").hidden = now.mode !== "date";
  $("foot-hours").textContent = now.hours || t("foot.hours.tba");
  booking.setMode(now.mode, now.mode === "date" ? now.date.slice(0, 10) : houseToday());
  fitStage();
}

// ---------- the nights ----------

function calendarLink(night, date) {
  const [hh, mm] = night.time.split(":").map(Number);
  const [y, m, d] = date.split("-").map(Number);
  const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 15);
  const start = Date.UTC(y, m - 1, d, hh, mm);
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: `${t("night." + night.id)} · Villa Prime`,
    dates: `${stamp(start)}/${stamp(start + night.hours * 3600000)}`,
    ctz: HOUSE_ZONE,
    location: t("cal.where"),
  });
  return "https://calendar.google.com/calendar/render?" + query;
}

function showNights() {
  const now = opening();
  const from = now.mode === "date" ? now.date.slice(0, 10) : houseToday();
  // with a date set, each night shows its next date and the list runs in date order
  const week = NIGHTS.map((night) => ({ night, date: now.mode === "tba" ? "" : addDays(from, (night.day - weekday(from) + 7) % 7) }));
  week.sort((a, b) => a.date.localeCompare(b.date));
  const rows = week.map(({ night, date }) => {
    const item = make("li", "night");

    const pick = make("button", "night__btn");
    pick.type = "button";
    pick.dataset.look = night.look;
    pick.setAttribute("aria-pressed", String(desk.look === night.look));
    const day = make("span", "night__day");
    day.append(make("b", "", date ? sayDate(date, "short") : t(`night.${night.id}.day`)), sayHour(night.time));
    const words = make("span", "night__words");
    words.append(make("span", "night__name", t("night." + night.id)), make("span", "night__meta", t(`night.${night.id}.meta`)));
    pick.append(day, words);
    pick.addEventListener("click", () => chooseLook(night.look));

    const acts = make("div", "night__acts");
    if (date) {
      const book = make("button", "chip", t("night.book"));
      book.type = "button";
      book.addEventListener("click", () => {
        booking.setDate(date);
        $("reservas").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      });
      const remind = make("a", "chip", t("night.remind"));
      remind.href = calendarLink(night, date);
      remind.target = "_blank";
      remind.rel = "noopener";
      acts.append(book, remind);
    } else {
      const notify = make("a", "chip", t("night.notify"));
      notify.href = "#vip";
      acts.append(notify);
    }
    item.append(pick, acts);
    return item;
  });
  $("nights").replaceChildren(...rows);
}

function markNights() {
  document.querySelectorAll(".night__btn").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.look === desk.look));
  });
}

// ---------- the menu ----------

function showMenu() {
  const lang = currentLang();
  const groups = MENU.map((group) => {
    const section = make("section", "menu__group");
    section.append(make("h3", "menu__name", t(group.group)));
    const items = make("ul");
    for (const [name, about] of group.items) {
      const item = make("li", "menu__item");
      item.append(make("b", "", name), make("span", "", about[lang] || about.pt));
      items.append(item);
    }
    section.append(items);
    return section;
  });
  $("carta-lists").replaceChildren(...groups);
}

// ---------- the live house ----------

const live = $("live");
const poster = $("poster");
const stageBox = document.querySelector(".live__stage");
const deskEl = $("desk");
const pill = $("desk-open");
let stage = null;
let hasStage = false;
let view = "palco";
let zone = "front"; // "front": hero and nights. "tour": the walk through the rooms.
let choice = null; // the visitor opened (true) or closed (false) the desk; null follows the page
let inLive = true;

const desk = createDesk({ strips: $("strips"), looks: $("looks"), readout: $("desk-read"), blackout: $("blackout") });
const sound = createSound({ onBeat: (strength) => stage && stage.kick(strength) });

function showDesk(moveFocus = false) {
  const open = hasStage && inLive && (choice == null ? roomy.matches && zone === "front" : choice);
  const held = deskEl.contains(document.activeElement); // the desk is about to fold away under the keyboard's focus
  deskEl.hidden = !open;
  pill.hidden = !(hasStage && inLive) || open;
  pill.setAttribute("aria-expanded", String(open));
  if (moveFocus) (open ? deskEl.querySelector("button") : pill).focus();
  else if (held && !open && !pill.hidden) pill.focus({ preventScroll: true });
}

pill.addEventListener("click", () => {
  choice = true;
  showDesk(true);
});
$("desk-close").addEventListener("click", () => {
  choice = false;
  showDesk(true);
});
deskEl.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  choice = false;
  showDesk(true);
});
roomy.addEventListener("change", () => showDesk());

/** The pictures that show a room: the stage has a set of its own for upright screens. */
function pictures(room) {
  return room === "palco" && upright.matches && VIEW_DATA.palcotall ? "palcotall" : room;
}

/** Without WebGL the house is shown in still pictures: one per room, and the stage in every look. */
function showStill() {
  const look = view === "palco" && desk.look && desk.look !== "casa" ? "-" + desk.look : "";
  const src = `media/${pictures(view)}${look}.webp`;
  if (poster.dataset.src === src) return;
  poster.dataset.src = src;
  poster.classList.add("is-changing");
  const next = new Image();
  next.onload = next.onerror = () => {
    if (poster.dataset.src !== src) return; // a newer picture was asked for meanwhile
    const first = $("poster-tall");
    if (first) first.remove(); // from here on the script chooses the picture
    poster.src = src;
    frameStill();
    poster.classList.remove("is-changing");
  };
  next.src = src;
}

/** Frames the still picture the way the live one is framed. */
function frameStill() {
  const place = VIEWS[pictures(view)] || VIEWS.palco;
  const tall = poster.clientWidth < poster.clientHeight;
  const at = tall ? place.tall : place.at;
  const spot = `${at[0] * 100}% ${at[1] * 100}%`;
  poster.style.objectPosition = spot;
  poster.style.transformOrigin = spot;
  poster.style.transform = `scale(${tall ? place.zoom : 1.04})`;
}
/**
 * On a phone the upright stage is enlarged from its foot just enough for the house sign to clear the words
 * of the first screen, whatever their length in each language.
 */
function fitStage() {
  const place = VIEWS.palcotall;
  if (stageBox && pictures("palco") === "palcotall") {
    const room = stageBox.clientHeight;
    const words = $("status").getBoundingClientRect().top - live.getBoundingClientRect().top - 18; // the same at any scroll
    if (room > 0) place.zoom = Math.min(1.38, Math.max(1.04, (1 - words / room) / (1 - place.sign)));
  }
  frameStill();
  if (stage) stage.refresh();
}
fitStage();
addEventListener("resize", fitStage);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStage);

function goStill() {
  hasStage = false;
  stage = null;
  live.classList.remove("live--on");
  live.classList.add("live--still");
  $("nogl").hidden = false;
  if (sound) sound.stop();
  showDesk();
  showStill();
}

function chooseLook(name) {
  desk.applyLook(name);
  if (!hasStage) showStill();
}

/** The house comes on circuit by circuit, the sign first. */
function powerOn() {
  desk.attach(stage);
  if (reduced) {
    CHANNELS.forEach((ch) => desk.send(ch, true));
    return;
  }
  for (const ch of CHANNELS) stage.setChannel(ch, 0, COLORS[desk.mix[ch].color], true);
  stage.setChannel("house", 0.05, COLORS.plain, true);
  const order = [
    ["neon", 450],
    ["led", 1150],
    ["bar", 1450],
    ["stageA", 1850],
    ["stageB", 2100],
    ["house", 2450],
  ];
  for (const [ch, wait] of order) {
    setTimeout(() => {
      if (!stage) return;
      if (ch === "neon") stage.flick("neon", 0.85);
      desk.send(ch);
    }, wait);
  }
}

function startStage() {
  stage = createStage($("stage"), {
    views: VIEW_DATA,
    still: reduced,
    small: small.matches,
    onReady() {
      hasStage = true;
      live.classList.add("live--on");
      showDesk();
      powerOn();
      // the other rooms are fetched once the stage is up
      const rest = Object.keys(VIEW_DATA).filter((name) => !name.startsWith("palco"));
      rest.forEach((name, i) => setTimeout(() => stage && stage.preload(name), 1500 + i * 900));
    },
    onView(name) {
      live.dataset.view = name.replace("tall", "");
    },
    onFail: goStill,
  });
  if (!stage) {
    goStill();
    return;
  }
  stage.setView(pictures(view));
  // a slow connection: after a while the still picture stops waiting in the dark
  setTimeout(() => {
    if (!hasStage) live.classList.add("live--slow");
  }, 7000);
}

function setZone(section) {
  const next = section.dataset.view;
  const nextZone = section.closest(".tour") ? "tour" : "front";
  if (nextZone !== zone) {
    zone = nextZone;
    choice = null;
    showDesk();
  }
  if (next === view) return;
  view = next;
  showView();
}

function showView() {
  if (live.classList.contains("live--still")) showStill();
  else if (stage) stage.setView(pictures(view));
}
// turning the screen swaps the stage's pictures
upright.addEventListener("change", () => {
  fitStage();
  showView();
});

if ("IntersectionObserver" in self) {
  // the room whose words cross the middle of the screen is the room on show
  const middle = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) setZone(entry.target);
    },
    { rootMargin: "-50% 0px -50% 0px" },
  );
  document.querySelectorAll("[data-view]").forEach((section) => middle.observe(section));

  new IntersectionObserver(([entry]) => {
    inLive = entry.isIntersecting;
    if (stage) stage.setActive(inLive);
    if (!inLive && sound && sound.playing) {
      sound.stop();
      $("sound").setAttribute("aria-pressed", "false");
    }
    showDesk();
  }).observe(live);

  // the section in view is marked in the top navigation
  const links = [...document.querySelectorAll(".top__nav a")];
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const link = links.find((a) => a.getAttribute("href") === "#" + entry.target.id);
        if (link && entry.isIntersecting) {
          links.forEach((a) => a.removeAttribute("aria-current"));
          link.setAttribute("aria-current", "true");
        } else if (link && link.getAttribute("aria-current")) {
          link.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-45% 0px -45% 0px" },
  );
  links.forEach((a) => {
    const target = document.querySelector(a.getAttribute("href"));
    if (target) seen.observe(target);
  });
}

live.addEventListener("pointermove", (event) => {
  if (!stage || event.pointerType !== "mouse") return;
  stage.setPointer((event.clientX / innerWidth - 0.5) * 2, (event.clientY / innerHeight - 0.5) * 2);
});

// sound check
const soundButton = $("sound");
if (!sound) soundButton.hidden = true;
else {
  soundButton.addEventListener("click", async () => {
    if (sound.playing) {
      sound.stop();
      soundButton.setAttribute("aria-pressed", "false");
      return;
    }
    const look = desk.look || "casa";
    sound.setLook(look, LOOKS[look].bpm);
    if (await sound.start()) {
      soundButton.setAttribute("aria-pressed", "true");
      toast(t("toast.sound"));
    }
  });
}
desk.onChange((look) => {
  markNights();
  if (sound && look) sound.setLook(look, LOOKS[look].bpm);
});

// ---------- the rest of the page ----------

const booking = createBooking({ toast });
const vip = createVip({ toast });
createPanel({
  toast,
  onChange() {
    showOpening();
    showNights();
  },
  onWipe() {
    booking.reset();
    vip.reset();
  },
});

document.querySelectorAll("[data-lang]").forEach((button) => {
  button.addEventListener("click", () => setLang(button.dataset.lang));
});

onLang(() => {
  showOpening();
  showNights();
  showMenu();
  desk.relabel();
  booking.relabel();
  vip.relabel();
});

setLang(firstLang(), false);
startStage();
