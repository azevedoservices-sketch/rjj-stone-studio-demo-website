// Language: Portuguese, Spanish or English. The page's HTML carries the Portuguese words;
// every element with data-t (or data-t-attr="attribute:key") is rewritten from js/words.js.
import { WORDS } from "./words.js";
import { read, write } from "./store.js";

export const LANGS = ["pt", "es", "en"];
const LOCALES = { pt: "pt-BR", es: "es-US", en: "en-US" };
export const HOUSE_ZONE = "America/New_York";

let lang = "pt";
const listeners = [];

/** Asked in the address (?lang=es), else chosen before, else the browser's language, else Portuguese. */
export function firstLang() {
  try {
    const asked = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(asked)) return asked;
  } catch {
    // no address to read
  }
  const saved = read("lang", null);
  if (LANGS.includes(saved)) return saved;
  for (const tag of navigator.languages || [navigator.language || ""]) {
    const two = String(tag).slice(0, 2).toLowerCase();
    if (LANGS.includes(two)) return two;
  }
  return "pt";
}

export function t(key, values) {
  let words = WORDS[lang][key];
  if (words == null) words = WORDS.pt[key];
  if (words == null) return key;
  if (values) for (const name of Object.keys(values)) words = words.split(`{${name}}`).join(String(values[name]));
  return words;
}

export function apply(root = document) {
  root.querySelectorAll("[data-t]").forEach((el) => {
    el.textContent = t(el.dataset.t);
  });
  root.querySelectorAll("[data-t-attr]").forEach((el) => {
    for (const pair of el.dataset.tAttr.split(";")) {
      const [attribute, key] = pair.split(":");
      el.setAttribute(attribute, t(key));
    }
  });
}

export function setLang(next, remember = true) {
  if (!LANGS.includes(next)) return;
  lang = next;
  if (remember) write("lang", lang);
  document.documentElement.lang = t("html.lang");
  document.title = t("page.title");
  apply();
  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  });
  listeners.forEach((fn) => fn(lang));
}

/** Runs after every change of language, once the fixed words are in place. */
export function onLang(fn) {
  listeners.push(fn);
}

export function currentLang() {
  return lang;
}

export function locale() {
  return LOCALES[lang];
}

// ---------- dates, always in the house's own time ----------

/** The instant of a wall-clock time in Framingham ("2027-02-06T21:00"). */
export function houseTime(wall) {
  const [date, time = "00:00"] = wall.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, hh, mm);
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: HOUSE_ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  // what the house clock shows at an instant, written as if it were UTC
  const shownAt = (instant) => {
    const at = {};
    for (const part of clock.formatToParts(new Date(instant))) at[part.type] = Number(part.value);
    return Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute);
  };
  // twice, because the first guess can fall on the other side of a clock change
  let instant = wanted;
  for (let pass = 0; pass < 2; pass++) instant -= shownAt(instant) - wanted;
  return new Date(instant);
}

/** Today's date in Framingham, "2026-12-29". */
export function houseToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: HOUSE_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const at = {};
  for (const part of parts) at[part.type] = part.value;
  return `${at.year}-${at.month}-${at.day}`;
}

/** "sexta, 6 de fevereiro, 21:00" in the page's language. style: "long", "day" (no time) or "short". */
export function sayDate(wall, style = "long") {
  const options = { timeZone: HOUSE_ZONE };
  if (style === "short") Object.assign(options, { day: "numeric", month: "short" });
  else Object.assign(options, { weekday: "long", day: "numeric", month: "long" });
  if (style === "long") Object.assign(options, { hour: "numeric", minute: "2-digit" });
  const when = wall.includes("T") ? houseTime(wall) : houseTime(wall + "T12:00");
  return new Intl.DateTimeFormat(locale(), options).format(when);
}

/** "20h", "8 pm" or "8 PM" from "20:00". */
export function sayHour(time) {
  const [hh, mm] = time.split(":").map(Number);
  if (lang === "pt") return mm ? `${hh}h${String(mm).padStart(2, "0")}` : `${hh}h`;
  const twelve = hh % 12 || 12;
  const half = hh < 12 ? "am" : "pm";
  const text = mm ? `${twelve}:${String(mm).padStart(2, "0")}` : String(twelve);
  return lang === "en" ? `${text} ${half.toUpperCase()}` : `${text} ${half}`;
}

/** Adds days to a "2027-02-06" date. */
export function addDays(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Day of the week of a "2027-02-06" date, 0 is Sunday. */
export function weekday(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
