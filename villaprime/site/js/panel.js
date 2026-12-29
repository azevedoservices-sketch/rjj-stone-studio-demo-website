// The house panel, as a demonstration: what the team would set (opening, WhatsApp, hours)
// and the sign-ups made on this device. It is in Portuguese, the language of the team.
import { config, list, write, wipe } from "./store.js";
import { houseTime, HOUSE_ZONE } from "./i18n.js";
import { saveFile, watchSave, copyText } from "./save.js";
import { onSend } from "./form.js";

const KINDS = { table: "Mesa", birthday: "Aniversário", private: "Evento privado" };

function sayWhen(iso) {
  try {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: HOUSE_ZONE, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "";
  }
}

function sayDay(date) {
  if (!date) return "Inauguração";
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

const TABLES = {
  vip: {
    file: "villa-prime-lista-vip.csv",
    empty: "Ninguém na lista ainda. Os cadastros feitos neste aparelho aparecem aqui.",
    columns: [
      ["Nome", (r) => r.name],
      ["WhatsApp", (r) => r.phone],
      ["E-mail", (r) => r.email],
      ["Código", (r) => r.code],
      ["Idioma", (r) => r.lang],
      ["Entrou em", (r) => sayWhen(r.at)],
    ],
  },
  book: {
    file: "villa-prime-reservas.csv",
    empty: "Nenhum pedido ainda. Os pedidos feitos neste aparelho aparecem aqui.",
    columns: [
      ["Código", (r) => r.code],
      ["Tipo", (r) => KINDS[r.kind] || r.kind],
      ["Pessoas", (r) => r.people],
      ["Data", (r) => sayDay(r.when)],
      ["Lugares", (r) => (r.kind === "private" ? "Casa inteira" : (r.seats || []).join(", "))],
      ["Nome", (r) => r.name],
      ["Contato", (r) => r.phone],
      ["Pedido especial", (r) => r.note],
      ["Feito em", (r) => sayWhen(r.at)],
    ],
  },
};

function cells(key) {
  const { columns } = TABLES[key];
  return [columns.map(([title]) => title), ...list(key).map((row) => columns.map(([, value]) => String(value(row) ?? "")))];
}

// a cell that starts like a formula is written as text, so a spreadsheet does not run it
const plain = (cell) => (/^[=+\-@\t\r]/.test(cell) ? "'" + cell : cell);

function csv(rows) {
  return "\ufeff" + rows.map((row) => row.map((cell) => `"${plain(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n") + "\r\n";
}

export function createPanel({ toast, onChange, onWipe }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("panel");
  const form = $("panel-form");
  const error = $("panel-error");
  const saved = $("panel-saved");
  const wipeButton = $("panel-wipe");
  let armed = 0;

  function showDate() {
    $("panel-date-field").hidden = form.elements.state.value !== "date";
  }

  function table(key) {
    const rows = cells(key);
    const host = $("panel-" + key);
    $(`panel-${key}-count`).textContent = String(rows.length - 1);
    if (rows.length === 1) {
      const empty = document.createElement("p");
      empty.className = "panel__empty";
      empty.textContent = TABLES[key].empty;
      host.replaceChildren(empty);
      return;
    }
    const grid = document.createElement("table");
    const head = grid.createTHead().insertRow();
    for (const title of rows[0]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = title;
      head.append(th);
    }
    const body = grid.createTBody();
    for (const row of rows.slice(1).reverse()) {
      const tr = body.insertRow();
      for (const cell of row) tr.insertCell().textContent = cell;
    }
    host.replaceChildren(grid);
  }

  function fill() {
    const now = config();
    // a set date that has passed shows as "open", the way the site itself treats it
    if (now.state === "date" && houseTime(now.date) <= new Date()) now.state = "open";
    form.elements.state.value = now.state;
    $("panel-date").value = now.date;
    $("panel-whatsapp").value = now.whatsapp;
    $("panel-hours").value = now.hours;
    error.hidden = true;
    saved.textContent = "";
    showDate();
    table("vip");
    table("book");
  }

  function close() {
    if (dialog.close) dialog.close();
    else dialog.removeAttribute("open");
  }

  $("panel-open").addEventListener("click", () => {
    fill();
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
  });
  $("panel-close").addEventListener("click", close);
  dialog.addEventListener("click", (event) => {
    // a click on the dimmed page around the panel, not on the space between its parts
    const box = dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (event.target === dialog && outside) close();
  });
  form.addEventListener("change", showDate);

  onSend(form, () => {
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    error.hidden = true;
    saved.textContent = "";
    const refuse = (field, words) => {
      error.textContent = words;
      error.hidden = false;
      field.setAttribute("aria-invalid", "true");
      field.focus();
    };
    const state = form.elements.state.value;
    const date = $("panel-date").value;
    const digits = $("panel-whatsapp").value.replace(/\D/g, "");
    if (state === "date") {
      if (!date) return refuse($("panel-date"), "Escolha o dia e a hora da inauguração.");
      if (houseTime(date) <= new Date()) return refuse($("panel-date"), "Essa data já passou. Escolha um dia e hora no futuro.");
    }
    if (digits && (digits.length < 10 || digits.length > 15)) return refuse($("panel-whatsapp"), "Confira o WhatsApp: use o número completo, com código do país. Exemplo: +1 508 555 0100.");
    const kept = write("config", { state, date: state === "date" ? date : "", whatsapp: digits, hours: $("panel-hours").value.trim() });
    saved.textContent = kept ? "Salvo. O site já mostra a mudança." : "Aplicado. Este navegador não guarda dados, então vale até fechar a página.";
    onChange();
  });

  for (const key of ["vip", "book"]) {
    $(`panel-${key}-copy`).addEventListener("click", async () => {
      const text = cells(key)
        .map((row) => row.map((cell) => plain(cell.replace(/[\t\n\r]+/g, " "))).join("\t"))
        .join("\n");
      toast((await copyText(text)) ? "Lista copiada. Cole em uma planilha." : "Não deu para copiar neste navegador.");
    });
    const download = $(`panel-${key}-csv`);
    watchSave((possible) => {
      download.hidden = !possible;
    });
    download.addEventListener("click", async () => {
      const result = await saveFile(TABLES[key].file, new Blob([csv(cells(key))], { type: "text/csv" }));
      if (result === "failed") toast("Não deu para baixar aqui. Use Copiar lista.");
    });
  }

  // erasing asks twice, inside the page
  wipeButton.addEventListener("click", () => {
    if (Date.now() - armed < 6000) {
      wipe();
      armed = 0;
      wipeButton.textContent = "Apagar os dados deste aparelho";
      fill();
      onChange();
      if (onWipe) onWipe();
      toast("Dados deste aparelho apagados.");
      return;
    }
    armed = Date.now();
    wipeButton.textContent = "Toque de novo para apagar tudo";
    setTimeout(() => {
      if (armed && Date.now() - armed >= 6000) {
        armed = 0;
        wipeButton.textContent = "Apagar os dados deste aparelho";
      }
    }, 6100);
  });

  document.addEventListener("villaprime:saved", () => {
    if (dialog.open) {
      table("vip");
      table("book");
    }
  });
}
