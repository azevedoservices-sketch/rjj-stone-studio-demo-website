// The lighting desk: six faders, a colour for three of them, and the ready-made looks.
// It holds what the visitor chose and sends it to the live picture.
import { CHANNELS, TINTABLE, COLORS, COLOR_ORDER, COLOR_CSS, LOOKS, LOOK_ORDER } from "./looks.js";
import { t } from "./i18n.js";

export function createDesk({ strips, looks, readout, blackout }) {
  const mix = {}; // circuit -> { level: 0..100, color: name }
  const parts = {}; // circuit -> its elements
  const chips = {};
  const listeners = [];
  let look = "casa";
  let stage = null;
  let black = false;

  for (const ch of CHANNELS) {
    const [color, level] = LOOKS.casa.mix[ch];
    mix[ch] = { level, color };
  }

  function send(ch, instant = false) {
    if (stage) stage.setChannel(ch, mix[ch].level / 100, COLORS[mix[ch].color], instant);
  }

  function paint(ch) {
    const { fader, value, swatch } = parts[ch];
    const { level, color } = mix[ch];
    const name = t("ch." + ch);
    fader.style.setProperty("--v", String(level / 100));
    fader.style.setProperty("--c", COLOR_CSS[color]);
    fader.setAttribute("aria-valuenow", String(level));
    fader.setAttribute("aria-valuetext", level + "%");
    fader.setAttribute("aria-label", name);
    value.textContent = String(level).padStart(2, "0");
    parts[ch].name.textContent = name;
    swatch.style.setProperty("--c", COLOR_CSS[color]);
    if (!swatch.disabled) swatch.setAttribute("aria-label", t("desk.color", { name, color: t("color." + color) }));
  }

  function paintLooks() {
    for (const name of LOOK_ORDER) {
      chips[name].textContent = t("look." + name);
      chips[name].setAttribute("aria-pressed", String(look === name));
    }
  }

  function changed() {
    listeners.forEach((fn) => fn(look));
  }

  function say(ch) {
    readout.textContent = t("desk.read", { name: t("ch." + ch), value: mix[ch].level });
  }

  function setLevel(ch, level) {
    level = Math.max(0, Math.min(100, Math.round(level)));
    if (level === mix[ch].level) return;
    mix[ch].level = level;
    if (look) {
      look = null;
      paintLooks();
      changed();
    }
    paint(ch);
    send(ch);
  }

  function nextColor(ch) {
    const at = COLOR_ORDER.indexOf(mix[ch].color);
    mix[ch].color = COLOR_ORDER[(at + 1) % COLOR_ORDER.length];
    if (look) {
      look = null;
      paintLooks();
      changed();
    }
    paint(ch);
    send(ch);
    readout.textContent = t("desk.color", { name: t("ch." + ch), color: t("color." + mix[ch].color) }).split(".")[0];
  }

  function applyLook(name, { instant = false, quiet = false } = {}) {
    if (!LOOKS[name]) return;
    look = name;
    for (const ch of CHANNELS) {
      const [color, level] = LOOKS[name].mix[ch];
      mix[ch] = { level, color };
      paint(ch);
      send(ch, instant);
    }
    paintLooks();
    if (!quiet) readout.textContent = t("toast.look", { name: t("look." + name) });
    changed();
  }

  // ----- build the desk -----
  for (const name of LOOK_ORDER) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.addEventListener("click", () => applyLook(name));
    chips[name] = chip;
    looks.append(chip);
  }

  CHANNELS.forEach((ch, index) => {
    const strip = document.createElement("div");
    strip.className = "strip";
    const number = document.createElement("span");
    number.className = "strip__num";
    number.textContent = String(index + 1).padStart(2, "0");
    number.setAttribute("aria-hidden", "true");

    const fader = document.createElement("div");
    fader.className = "fader";
    fader.tabIndex = 0;
    fader.setAttribute("role", "slider");
    fader.setAttribute("aria-orientation", "vertical");
    fader.setAttribute("aria-valuemin", "0");
    fader.setAttribute("aria-valuemax", "100");
    const cap = document.createElement("span");
    cap.className = "fader__cap";
    fader.append(cap);

    const value = document.createElement("span");
    value.className = "strip__val";
    value.setAttribute("aria-hidden", "true");

    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "swatch";
    swatch.disabled = !TINTABLE.includes(ch);
    if (swatch.disabled) swatch.setAttribute("aria-hidden", "true");
    swatch.addEventListener("click", () => nextColor(ch));

    const name = document.createElement("span");
    name.className = "strip__name";
    name.setAttribute("aria-hidden", "true");

    const fromPointer = (event) => {
      const box = fader.getBoundingClientRect();
      setLevel(ch, (1 - (event.clientY - box.top - 6) / (box.height - 12)) * 100);
    };
    fader.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      fader.setPointerCapture(event.pointerId);
      fader.classList.add("fader--held");
      fromPointer(event);
      event.preventDefault();
      fader.focus({ preventScroll: true });
    });
    fader.addEventListener("pointermove", (event) => {
      if (fader.hasPointerCapture(event.pointerId)) fromPointer(event);
    });
    const release = (event) => {
      if (!fader.hasPointerCapture(event.pointerId)) return;
      fader.releasePointerCapture(event.pointerId);
      fader.classList.remove("fader--held");
      say(ch);
    };
    fader.addEventListener("pointerup", release);
    fader.addEventListener("pointercancel", release);
    fader.addEventListener("keydown", (event) => {
      const steps = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 20, PageDown: -20 };
      let level = null;
      if (event.key in steps) level = mix[ch].level + steps[event.key];
      else if (event.key === "Home") level = 0;
      else if (event.key === "End") level = 100;
      if (level == null) return;
      event.preventDefault();
      setLevel(ch, level);
      say(ch);
    });

    parts[ch] = { fader, value, swatch, name };
    strip.append(number, fader, value, swatch, name);
    strips.append(strip);
    paint(ch);
  });
  paintLooks();

  blackout.addEventListener("click", () => {
    black = !black;
    blackout.setAttribute("aria-pressed", String(black));
    if (stage) stage.setDim(black ? 0 : 1);
  });

  return {
    applyLook,
    /** Connects the live picture; until then the desk only keeps its settings. */
    attach(live) {
      stage = live;
    },
    /** Sends one circuit to the picture again, as the house powers on. */
    send,
    /** Rewrites the labels after a change of language. */
    relabel() {
      CHANNELS.forEach(paint);
      paintLooks();
      readout.textContent = "";
    },
    onChange(fn) {
      listeners.push(fn);
    },
    get look() {
      return look;
    },
    get mix() {
      return mix;
    },
  };
}
