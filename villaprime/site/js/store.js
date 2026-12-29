// What this demonstration remembers, in this browser only. A browser may refuse storage:
// then everything still works until the page is closed.

const PREFIX = "villaprime.";
const memory = {};

export function read(key, fallback) {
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
    return true;
  } catch {
    return false;
  }
}

export function wipe() {
  for (const key of ["config", "vip", "book"]) {
    delete memory[key];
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

export function config() {
  const saved = read("config", {});
  const merged = { ...START, ...(saved && typeof saved === "object" ? saved : {}) };
  if (!["tba", "date", "open"].includes(merged.state)) merged.state = "tba";
  if (merged.state === "date" && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(merged.date)) merged.state = "tba";
  return merged;
}

export function list(key) {
  const rows = read(key, []);
  return Array.isArray(rows) ? rows : [];
}

export function add(key, row) {
  const rows = list(key);
  rows.push(row);
  return write(key, rows);
}

/** A short code people can read out loud: no 0/O or 1/I. */
export function code(prefix, length) {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  if (self.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return prefix + Array.from(bytes, (b) => letters[b % letters.length]).join("");
}
