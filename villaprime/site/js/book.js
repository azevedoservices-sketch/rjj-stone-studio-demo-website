// Reservations: a floor plan drawn from the same 3D model as the pictures, and the request form.
import { PLAN } from "./data.js";
import { t, sayDate, houseToday, currentLang } from "./i18n.js";
import { add, list, code, config } from "./store.js";
import { onSend } from "./form.js";
import { copyText } from "./save.js";

const SVG = "http://www.w3.org/2000/svg";
const CM = 100; // the plan is drawn in centimetres so its type sizes stay whole numbers

function svg(name, attributes = {}, text) {
  const node = document.createElementNS(SVG, name);
  for (const key of Object.keys(attributes)) node.setAttribute(key, attributes[key]);
  if (text != null) node.textContent = text;
  return node;
}

export function createBooking({ toast }) {
  const $ = (id) => document.getElementById(id);
  const draw = $("plan");
  const form = $("book-form");
  const done = $("book-done");
  const people = $("people");
  const when = $("when");
  const error = $("book-error");
  const wide = matchMedia("(min-width: 861px)");
  const seats = [...PLAN.tables.map((s) => ({ ...s, kind: "table" })), ...PLAN.booths.map((s) => ({ ...s, kind: "booth" }))];
  const room = seats.reduce((sum, s) => sum + s.seats, 0);
  const picked = new Set();
  let mode = "tba";
  let earliest = "";
  let message = "";

  const kind = () => form.elements.kind.value;

  // ----- the plan -----
  function drawPlan() {
    const [across, deep] = PLAN.room;
    const flat = wide.matches; // on a wide screen the plan lies on its side, stage to the right
    const at = (x, y) => (flat ? [y * CM, (x + across / 2) * CM] : [(x + across / 2) * CM, (deep - y) * CM]);
    const box = (x0, y0, x1, y1) => {
      const [ax, ay] = at(x0, y0);
      const [bx, by] = at(x1, y1);
      return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) };
    };
    const W = (flat ? deep : across) * CM;
    const H = (flat ? across : deep) * CM;
    const root = svg("svg", { viewBox: `-30 -30 ${W + 60} ${H + 60}`, role: "group", "aria-label": t("plan.label") });
    const tag = (words, x, y) => {
      const [px, py] = at(x, y);
      root.append(svg("text", { class: "plan__tag", x: px, y: py }, words));
    };

    root.append(svg("rect", { class: "plan__room", x: 0, y: 0, width: W, height: H }));

    // stage with its curved front, and the wings beside it
    const stage = PLAN.stage;
    const half = Math.asin(stage.half / stage.radius);
    const points = [at(-stage.half, stage.y1), at(stage.half, stage.y1)];
    for (let i = 0; i <= 16; i++) {
      const a = half - (i / 16) * 2 * half;
      points.push(at(stage.radius * Math.sin(a), stage.centre - stage.radius * Math.cos(a)));
    }
    for (const side of [-1, 1]) root.append(svg("rect", { class: "plan__wing", ...box(side * stage.half, stage.side, (side * across) / 2, stage.y1) }));
    root.append(svg("polygon", { class: "plan__stage", points: points.map((p) => p.join(",")).join(" ") }));
    tag(t("plan.stage"), 0, (stage.y1 + stage.side) / 2 - 0.1);
    tag(t("plan.floor"), 0, stage.y0 - 1.2);

    // bar: first come, first served
    root.append(svg("rect", { class: "plan__bar", ...box(PLAN.bar.x0, PLAN.bar.y0, PLAN.bar.x1, PLAN.bar.y1) }));
    for (const [x, y] of PLAN.stools) {
      const [px, py] = at(x, y);
      root.append(svg("circle", { class: "plan__stool", cx: px, cy: py, r: 17 }));
    }
    tag(t("plan.bar"), (PLAN.bar.x0 + PLAN.bar.x1) / 2, PLAN.bar.y1 + 0.75);

    root.append(svg("rect", { class: "plan__step", ...box(PLAN.lounge.x0, PLAN.lounge.y0, PLAN.lounge.x1, PLAN.lounge.y1) }));
    tag(t("plan.lounge"), (PLAN.lounge.x0 + PLAN.lounge.x1) / 2, PLAN.lounge.y1 + 0.75);

    // door
    const [dx0, dy0] = at(PLAN.door.x0, 0);
    const [dx1, dy1] = at(PLAN.door.x1, 0);
    root.append(svg("line", { class: "plan__door", x1: dx0, y1: dy0, x2: dx1, y2: dy1 }));
    tag(t("plan.door"), 0, flat ? 2.1 : 0.9);

    for (const seat of seats) {
      const [px, py] = at(seat.x, seat.y);
      const short = seat.kind === "table" ? seat.id.slice(1) : seat.id;
      const group = svg("g", {
        class: "seat",
        role: "button",
        tabindex: "0",
        "aria-pressed": String(picked.has(seat.id)),
        "aria-label": t(seat.kind === "table" ? "plan.table" : "plan.booth", { id: short, n: seat.seats }),
        "data-id": seat.id,
      });
      if (seat.kind === "table") {
        group.append(svg("circle", { class: "seat__hit", cx: px, cy: py, r: 70 }));
        group.append(svg("circle", { class: "seat__shape", cx: px, cy: py, r: 56 }));
      } else {
        const b = box(seat.x - 1.05, seat.y - 1.2, seat.x + 1.05, seat.y + 1.2);
        group.append(svg("rect", { class: "seat__shape", ...b, rx: 26 }));
      }
      group.append(svg("text", { class: "seat__label", x: px, y: py }, short));
      root.append(group);
    }
    draw.replaceChildren(root);
    draw.classList.toggle("plan--upright", !flat);
    draw.classList.toggle("plan--whole", kind() === "private");
  }

  function toggle(id) {
    if (kind() === "private") return;
    if (picked.has(id)) picked.delete(id);
    else picked.add(id);
    const node = draw.querySelector(`[data-id="${id}"]`);
    if (node) node.setAttribute("aria-pressed", String(picked.has(id)));
    showPicked();
  }

  draw.addEventListener("click", (event) => {
    const seat = event.target.closest(".seat");
    if (seat) toggle(seat.dataset.id);
  });
  draw.addEventListener("keydown", (event) => {
    const seat = event.target.closest(".seat");
    if (!seat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    toggle(seat.dataset.id);
  });

  function count() {
    const n = Number(people.value);
    return Number.isInteger(n) ? n : NaN;
  }

  function showPicked() {
    const whole = kind() === "private";
    const ids = seats.filter((s) => picked.has(s.id));
    const fit = ids.reduce((sum, s) => sum + s.seats, 0);
    $("picked-list").textContent = whole ? t("book.whole") : ids.length ? ids.map((s) => s.id).join(", ") : t("book.none");
    $("picked-seats").textContent = whole ? "—" : t("book.fit", { n: fit });
    $("picked").classList.toggle("picked--short", !whole && ids.length > 0 && fit < count());
    draw.classList.toggle("plan--whole", whole);
  }

  function showWhen() {
    const dated = mode !== "tba";
    when.hidden = !dated;
    when.required = dated;
    when.min = earliest;
    if (dated && when.value && when.value < earliest) when.value = earliest;
    $("when-hint").textContent = dated ? t("book.when.from", { date: sayDate(earliest, "day") }) : t("book.when.tba");
  }

  // ----- the form -----
  $("people-less").addEventListener("click", () => {
    people.value = String(Math.max(1, (count() || 1) - 1));
    showPicked();
  });
  $("people-more").addEventListener("click", () => {
    people.value = String(Math.min(120, (count() || 0) + 1));
    showPicked();
  });
  people.addEventListener("input", showPicked);
  form.addEventListener("change", (event) => {
    if (event.target.name === "kind") showPicked();
  });

  function refuse(field, words) {
    error.textContent = words;
    error.hidden = false;
    if (field) {
      if (form.contains(field)) field.setAttribute("aria-invalid", "true"); // a seat on the plan is a button, not a field
      field.focus();
    }
    return false;
  }

  function check() {
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    error.hidden = true;
    const n = count();
    if (!(n >= 1 && n <= 120)) return refuse(people, t("err.people"));
    if (kind() !== "private") {
      if (n > room) return refuse(people, t("err.many", { m: room }));
      if (!picked.size) return refuse(draw.querySelector(".seat"), t("err.pick"));
      const fit = seats.filter((s) => picked.has(s.id)).reduce((sum, s) => sum + s.seats, 0);
      if (fit < n) return refuse(draw.querySelector('.seat[aria-pressed="false"]'), t("err.seats", { m: fit, n }));
    }
    if (mode !== "tba" && !(when.value && when.value >= earliest)) return refuse(when, t("err.date", { date: sayDate(earliest, "day") }));
    const name = $("book-name");
    if (name.value.trim().length < 2) return refuse(name, t("err.name"));
    const phone = $("book-phone");
    const digits = phone.value.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) return refuse(phone, t("err.phone"));
    return true;
  }

  function write(row) {
    const kinds = { table: "book.kind.table", birthday: "book.kind.birthday", private: "book.kind.private" };
    const lines = [
      t("msg.head"),
      `${t("msg.code")}: ${row.code}`,
      `${t("msg.kind")}: ${t(kinds[row.kind])}`,
      `${t("msg.people")}: ${row.people}`,
      `${t("msg.when")}: ${row.when ? sayDate(row.when, "day") : t("msg.when.tba")}`,
      `${t("msg.seats")}: ${row.kind === "private" ? t("book.whole") : row.seats.join(", ")}`,
      `${t("msg.name")}: ${row.name}`,
      `${t("msg.phone")}: ${row.phone}`,
    ];
    if (row.note) lines.push(`${t("msg.note")}: ${row.note}`);
    return lines.join("\n");
  }

  onSend(form, () => {
    if (!check()) return;
    const row = {
      code: code("VP-R-", 4, list("book").map((r) => r.code)),
      kind: kind(),
      people: count(),
      when: mode === "tba" ? "" : when.value,
      seats: kind() === "private" ? [] : seats.filter((s) => picked.has(s.id)).map((s) => s.id),
      name: $("book-name").value.trim(),
      phone: $("book-phone").value.trim(),
      note: $("book-note").value.trim(),
      lang: currentLang(),
      at: new Date().toISOString(),
    };
    add("book", row);
    message = write(row);
    $("book-done-title").textContent = t("book.done.title", { name: row.name.split(/\s+/)[0] });
    $("book-done-text").textContent = message;
    const house = config().whatsapp.replace(/\D/g, "");
    const link = $("book-wa");
    link.hidden = !house;
    $("book-wa-off").hidden = !!house;
    if (house) link.href = `https://wa.me/${house}?text=${encodeURIComponent(message)}`;
    else link.removeAttribute("href");
    form.reset();
    picked.clear();
    drawPlan();
    showPicked();
    form.hidden = true;
    done.hidden = false;
    done.focus();
    document.dispatchEvent(new CustomEvent("villaprime:saved"));
  });

  $("book-copy").addEventListener("click", async () => {
    if (await copyText(message)) toast(t("toast.copied"));
    else {
      const range = document.createRange();
      range.selectNodeContents($("book-done-text"));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      toast(t("toast.copyfail"));
    }
  });

  $("book-again").addEventListener("click", () => {
    done.hidden = true;
    form.hidden = false;
    showPicked();
    $("kind-table").focus();
  });

  wide.addEventListener("change", drawPlan);
  drawPlan();
  showPicked();
  showWhen();

  return {
    /** mode: "tba", "date" or "open". earliest: first day that can be asked for, "2027-02-06". */
    setMode(next, first) {
      mode = next;
      earliest = next === "tba" ? "" : first > houseToday() ? first : houseToday();
      showWhen();
    },
    /** Fills in a day chosen from the list of nights. */
    setDate(date) {
      if (mode === "tba") return;
      when.value = date < earliest ? earliest : date;
      if (!done.hidden) {
        done.hidden = true;
        form.hidden = false;
      }
    },
    /** Back to an empty form, with nobody's request left on show. */
    reset() {
      form.reset();
      picked.clear();
      message = "";
      $("book-done-text").textContent = "";
      $("book-done-title").textContent = "";
      error.hidden = true;
      done.hidden = true;
      form.hidden = false;
      drawPlan();
      showPicked();
    },
    relabel() {
      drawPlan();
      showPicked();
      showWhen();
      error.hidden = true;
      // a finished request is shown in the language it was written in
    },
  };
}
