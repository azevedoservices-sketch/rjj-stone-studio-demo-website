// The VIP list: sign-up with consent, then a pass drawn as a picture with a QR code.
import { t, locale, currentLang, HOUSE_ZONE } from "./i18n.js";
import { add, list, code } from "./store.js";
import { saveFile, watchSave } from "./save.js";
import { onSend } from "./form.js";

const W = 1080;
const H = 1500;
const INK = "#0b0b0d";
const BONE = "#f0e8d8";
const MUTE = "#a69f91";
const GOLD = "#d9b25a";
const MARK = "M1.8 0 22 42.6 42.2 0M57.6 0v44M72.8 0v42.4h23.4M109.8 0v42.4h23.4M146.8 44 167.2 1.4 187.6 44";

function loadPicture(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // so the pass can still be turned into a picture inside a locked-down frame
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** The last ten digits of a phone number, so "+1 508 555 0100" and "(508) 555-0100" are the same number. */
const tail = (phone) => String(phone || "").replace(/\D/g, "").slice(-10);
/** A first name without capitals or accents, to tell two people on one phone apart. */
const first = (name) =>
  String(name || "")
    .trim()
    .split(/\s+/)[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function spaced(pen, words, x, y, gap) {
  // letter-spacing by hand, so every browser draws it the same
  let at = x;
  for (const letter of words) {
    pen.fillText(letter, at, y);
    at += pen.measureText(letter).width + gap;
  }
  return at - gap;
}

function spacedWidth(pen, words, gap) {
  let width = 0;
  for (const letter of words) width += pen.measureText(letter).width + gap;
  return width - gap;
}

async function drawPass(canvas, row, withPhoto = true) {
  canvas.width = W; // also clears it, and forgets a picture the browser would not let back out
  canvas.height = H;
  const pen = canvas.getContext("2d");
  if (document.fonts && document.fonts.load) {
    await Promise.all([document.fonts.load('800 100px "Archivo"'), document.fonts.load('500 30px "DM Mono"'), document.fonts.load('400 30px "DM Mono"')]).catch(() => {});
  }
  const photo = withPhoto ? await loadPicture("media/palco.webp") : null;

  pen.fillStyle = INK;
  pen.fillRect(0, 0, W, H);

  // the house, behind the name
  if (photo) {
    const top = 860;
    const scale = Math.max(W / photo.width, top / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    pen.drawImage(photo, (W - w) / 2, (top - h) * 0.4, w, h);
    const shade = pen.createLinearGradient(0, 0, 0, top);
    shade.addColorStop(0, "rgba(11,11,13,0.55)");
    shade.addColorStop(0.35, "rgba(11,11,13,0.1)");
    shade.addColorStop(0.72, "rgba(11,11,13,0.8)");
    shade.addColorStop(1, INK);
    pen.fillStyle = shade;
    pen.fillRect(0, 0, W, top + 2);
  }

  // wordmark
  pen.save();
  pen.translate(72, 76);
  pen.scale(1.5, 1.5);
  pen.strokeStyle = GOLD;
  pen.lineWidth = 3.2;
  pen.stroke(new Path2D(MARK));
  pen.lineWidth = 1;
  pen.stroke(new Path2D("M0 60h46M144 60h46"));
  pen.fillStyle = GOLD;
  pen.font = '400 12px "Archivo", Arial, sans-serif';
  pen.textBaseline = "alphabetic";
  spaced(pen, "PRIME", 96 - spacedWidth(pen, "PRIME", 9.5) / 2, 64.4, 9.5);
  pen.restore();

  pen.textBaseline = "alphabetic";
  pen.fillStyle = GOLD;
  pen.font = '500 26px "DM Mono", monospace';
  const kind = t("pass.kind").toUpperCase();
  spaced(pen, kind, W - 72 - spacedWidth(pen, kind, 6), 112, 6);

  // the name, as large as fits, on one or two lines
  const name = row.name.toUpperCase();
  const fits = (words, size) => {
    pen.font = `800 extra-condensed ${size}px "Archivo", "Arial Narrow", Arial, sans-serif`;
    return pen.measureText(words).width <= W - 144;
  };
  let lines = [name];
  let size = 196;
  while (size > 96 && !fits(name, size)) size -= 6;
  if (!fits(name, size) && name.includes(" ")) {
    const words = name.split(" ");
    let best = 1;
    for (let i = 1; i < words.length; i++) {
      if (Math.abs(words.slice(0, i).join(" ").length - name.length / 2) < Math.abs(words.slice(0, best).join(" ").length - name.length / 2)) best = i;
    }
    lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")];
    size = 150;
    while (size > 54 && !(fits(lines[0], size) && fits(lines[1], size))) size -= 6;
  } else {
    while (size > 54 && !fits(name, size)) size -= 6;
  }
  pen.fillStyle = BONE;
  pen.font = `800 extra-condensed ${size}px "Archivo", "Arial Narrow", Arial, sans-serif`;
  const base = 880;
  lines.forEach((line, i) => pen.fillText(line, 72, base - (lines.length - 1 - i) * size * 0.9, W - 144));

  pen.fillStyle = MUTE;
  pen.font = '400 34px "Archivo", Arial, sans-serif';
  pen.fillText(t("pass.line"), 72, 946, W - 144);

  // tear line
  pen.strokeStyle = "rgba(240,232,216,0.3)";
  pen.lineWidth = 2;
  pen.setLineDash([10, 12]);
  pen.beginPath();
  pen.moveTo(56, 1022);
  pen.lineTo(W - 56, 1022);
  pen.stroke();
  pen.setLineDash([]);
  pen.fillStyle = "#08080a";
  for (const x of [0, W]) {
    pen.beginPath();
    pen.arc(x, 1022, 30, 0, Math.PI * 2);
    pen.fill();
  }

  // QR code: the sign-up code, readable by any phone
  const tile = 330;
  const left = 72;
  const top = 1096;
  pen.fillStyle = BONE;
  pen.beginPath();
  pen.roundRect ? pen.roundRect(left, top, tile, tile, 18) : pen.rect(left, top, tile, tile);
  pen.fill();
  if (typeof self.qrcode === "function") {
    const qr = self.qrcode(0, "M");
    qr.addData("VILLAPRIME-VIP:" + row.code);
    qr.make();
    const count = qr.getModuleCount();
    const cell = Math.floor((tile - 44) / count);
    const inset = (tile - cell * count) / 2;
    pen.fillStyle = INK;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) pen.fillRect(left + inset + c * cell, top + inset + r * cell, cell, cell);
      }
    }
  }

  const column = left + tile + 56;
  pen.fillStyle = MUTE;
  pen.font = '400 24px "DM Mono", monospace';
  spaced(pen, t("pass.code").toUpperCase(), column, top + 34, 4);
  pen.fillStyle = BONE;
  pen.font = '500 62px "DM Mono", monospace';
  pen.fillText(row.code, column, top + 108, W - column - 72);
  pen.fillStyle = MUTE;
  pen.font = '400 24px "DM Mono", monospace';
  spaced(pen, t("pass.since").toUpperCase(), column, top + 186, 4);
  pen.fillStyle = BONE;
  pen.font = '500 34px "DM Mono", monospace';
  const since = new Intl.DateTimeFormat(locale(), { timeZone: HOUSE_ZONE, day: "numeric", month: "short", year: "numeric" }).format(new Date(row.at));
  pen.fillText(since, column, top + 236, W - column - 72);
  pen.fillStyle = MUTE;
  pen.font = '400 24px "DM Mono", monospace';
  pen.fillText("85 Hollis St · Framingham, MA", column, top + tile - 8, W - column - 72);

  pen.strokeStyle = "rgba(240,232,216,0.16)";
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, W - 2, H - 2);
}

export function createVip({ toast }) {
  const $ = (id) => document.getElementById(id);
  const form = $("vip-form");
  const pass = $("pass");
  const canvas = $("pass-canvas");
  const picture = $("pass-img");
  const error = $("vip-error");
  const save = $("pass-save");
  let shown = null;

  watchSave((possible) => {
    save.hidden = !possible;
  });

  function refuse(field, words) {
    error.textContent = words;
    error.hidden = false;
    field.setAttribute("aria-invalid", "true");
    field.focus();
    return false;
  }

  function check() {
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    error.hidden = true;
    const name = $("vip-name");
    const phone = $("vip-phone");
    const email = $("vip-email");
    const digits = phone.value.replace(/\D/g, "");
    if (name.value.trim().length < 2) return refuse(name, t("err.name"));
    if (!phone.value.trim() && !email.value.trim()) return refuse(phone, t("err.contact"));
    if (phone.value.trim() && (digits.length < 10 || digits.length > 15)) return refuse(phone, t("err.phone"));
    if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) return refuse(email, t("err.email"));
    if (!$("vip-ok").checked) return refuse($("vip-ok"), t("err.consent"));
    return true;
  }

  async function show(row, moveFocus = true) {
    shown = row;
    await drawPass(canvas, row);
    try {
      picture.src = canvas.toDataURL("image/png");
    } catch {
      // the browser will not let this picture out of the canvas: draw the pass without the photo
      await drawPass(canvas, row, false);
      picture.src = canvas.toDataURL("image/png");
    }
    picture.alt = t("pass.alt", { name: row.name, code: row.code });
    form.hidden = true;
    pass.hidden = false;
    if (moveFocus) pass.focus();
  }

  onSend(form, () => {
    if (!check()) return;
    const phone = $("vip-phone").value.trim();
    const email = $("vip-email").value.trim().toLowerCase();
    const digits = phone.replace(/\D/g, "");
    // the same person signing up again on this device gets the same pass: same contact and same first name
    const same = (r) => {
      const theirs = tail(r.phone);
      const contact = (email && r.email === email) || (digits.length >= 10 && theirs === tail(digits));
      return contact && first(r.name) === first($("vip-name").value);
    };
    const rows = list("vip");
    let row = rows.find(same);
    if (!row) {
      row = { code: code("VP-", 6, rows.map((r) => r.code)), name: $("vip-name").value.trim(), phone, email, consent: true, lang: currentLang(), at: new Date().toISOString() };
      add("vip", row);
      document.dispatchEvent(new CustomEvent("villaprime:saved"));
    }
    form.reset();
    show(row);
  });

  save.addEventListener("click", () => {
    if (!shown) return;
    canvas.toBlob(async (blob) => {
      const result = blob ? await saveFile(`villa-prime-vip-${shown.code}.png`, blob) : "failed";
      if (result === "saved") toast(t("toast.saved"));
      else if (result === "failed") toast(t("toast.savefail"));
    }, "image/png");
  });

  $("pass-again").addEventListener("click", () => {
    pass.hidden = true;
    form.hidden = false;
    shown = null;
    $("vip-name").focus();
  });

  // the pass leans toward the pointer
  const card = $("pass-card");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    card.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 12}deg`);
      card.style.setProperty("--rx", `${(0.5 - (event.clientY - box.top) / box.height) * 9}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--ry", "0deg");
      card.style.setProperty("--rx", "0deg");
    });
  }

  return {
    /** Draws the pass again in the new language. */
    /** Back to the empty form, with nobody's pass left on show. */
    reset() {
      shown = null;
      picture.removeAttribute("src");
      picture.alt = "";
      form.reset();
      error.hidden = true;
      pass.hidden = true;
      form.hidden = false;
    },
    relabel() {
      error.hidden = true;
      if (shown && !pass.hidden) show(shown, false);
    },
  };
}
