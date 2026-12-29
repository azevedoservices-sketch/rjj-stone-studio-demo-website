// What this demonstration remembers, in this browser only. A browser may refuse storage:
// then everything still works until the page is closed.

const PREFIX = "villaprime.";
const memory = {};
const unkept = new Set(); // keys the browser refused to keep: this visit's copy is the newer one

export function read(key, fallback) {
  if (unkept.has(key)) return memory[key];
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw != null) return JSON.parse(raw);
  } catch {
    // storage refused or the saved text is broken: use what this visit holds
  }
  return key in memory ? memory[key] : fallback;
}

/** Returns false when the browser did not keep it. */
export function write(key, value) {
  memory[key] = value;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    unkept.delete(key);
    return true;
  } catch {
    unkept.add(key);
    return false;
  }
}

export function wipe() {
  for (const key of ["config", "vip", "book"]) {
    delete memory[key];
    unkept.delete(key);
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      // nothing to remove
    }
  }
}

// state: "tba" (no opening date yet), "date" (opening set, the countdown runs) or "open".
// date: the opening as house wall time, "2027-02-06T21:00". whatsapp: digits with country code.
const START = { state: "tba", date: "", whatsapp: "", hours: "" };

/** The settings, whatever was saved: anything of the wrong kind falls back to the start. */
export function config() {
  const saved = read("config", {});
  const from = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  const merged = { ...START };
  for (const key of Object.keys(START)) if (typeof from[key] === "string") merged[key] = from[key].slice(0, 200);
  if (!["tba", "date", "open"].includes(merged.state)) merged.state = "tba";
  const real = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(merged.date);
  if (!real || +real[2] < 1 || +real[2] > 12 || +real[3] < 1 || +real[3] > 31 || +real[4] > 23 || +real[5] > 59) {
    merged.date = "";
    if (merged.state === "date") merged.state = "tba";
  }
  merged.whatsapp = merged.whatsapp.replace(/\D/g, "").slice(0, 15);
  return merged;
}

// What a saved row holds. Anything else, or of another kind, is dropped when the list is read.
const text = (value, most = 200) => (typeof value === "string" ? value.slice(0, most) : typeof value === "number" ? String(value) : "");
const SHAPES = {
  vip: (r) => ({ code: text(r.code, 20), name: text(r.name, 80), phone: text(r.phone, 30), email: text(r.email, 120), consent: r.consent === true, lang: text(r.lang, 5), at: text(r.at, 40) }),
  book: (r) => ({
    code: text(r.code, 20),
    kind: ["table", "birthday", "private"].includes(r.kind) ? r.kind : "table",
    people: Number.isInteger(r.people) && r.people > 0 && r.people <= 120 ? r.people : 1,
    when: /^\d{4}-\d{2}-\d{2}$/.test(r.when) ? r.when : "",
    seats: Array.isArray(r.seats) ? r.seats.filter((s) => typeof s === "string").map((s) => s.slice(0, 6)).slice(0, 20) : [],
    name: text(r.name, 80),
    phone: text(r.phone, 30),
    note: text(r.note, 500),
    lang: text(r.lang, 5),
    at: text(r.at, 40),
  }),
};

/** The saved rows of "vip" or "book", newest last, at most 500. */
export function list(key) {
  const rows = read(key, []);
  if (!Array.isArray(rows) || !SHAPES[key]) return [];
  return rows
    .filter((row) => row && typeof row === "object" && !Array.isArray(row))
    .slice(-500)
    .map(SHAPES[key]);
}

export function add(key, row) {
  const rows = list(key);
  rows.push(row);
  return write(key, rows);
}

/** A short code people can read out loud: no 0/O or 1/I. taken: codes already given out. */
export function code(prefix, length, taken = []) {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; ; attempt++) {
    const bytes = new Uint8Array(length);
    if (self.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
    const made = prefix + Array.from(bytes, (b) => letters[b % letters.length]).join("");
    if (!taken.includes(made) || attempt > 50) return made;
  }
}
