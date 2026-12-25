import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { pt } from "@/i18n/pt";
import { fill } from "@/lib/format";
import { giftDate, money, net, type Gift } from "@/lib/giving";
import type { Lang } from "@/lib/routes";

export type Issuer = { legalName: string; ein?: string; address: string };
const DICT = { pt, en, es };
const INK = "#0a0814", SOFT = "#574f68", LINE = "#cfc4bd", ACCENT = "#5b21c9", CREAM = "#f4ede3";
/** The built-in fonts cover Portuguese, Spanish and English. Names with other letters are set in Liberation Sans, which has Polish, Turkish, Greek, Russian and more. */
const EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const plain = (s: string) => [...s].every((c) => /[\x20-\x7e\xa0-\xff]/.test(c) || EXTRA.has(c));
const tidy = (s: string) => s.normalize("NFC").replaceAll("\u00a0", " ");
const wide = (bold?: boolean) => path.join(process.cwd(), "src", "fonts", `LiberationSans-${bold ? "Bold" : "Regular"}.ttf`);

let logo: Promise<Buffer> | null = null;
let wall: Promise<Buffer> | null = null;
/** The church's stage wall, dark enough for text. The same piece that tops the ticket on the site. */
const band = () => (wall ??= readFile(path.join(process.cwd(), "public", "telao-violeta.webp")).then((b) => sharp(b).resize(1224, 392).composite([{ input: { create: { width: 1224, height: 392, channels: 4, background: { r: 10, g: 8, b: 20, alpha: 0.62 } } } }]).jpeg({ quality: 78 }).toBuffer()));
const mark = () => (logo ??= readFile(path.join(process.cwd(), "public", "logo.webp")).then((b) => sharp(b).resize(360).png().toBuffer()));

async function paper(lang: Lang, title: string, total: { label: string; sum: string }, draw: (doc: PDFKit.PDFDocument, text: (s: string, x: number, y: number, o?: { size?: number; bold?: boolean; color?: string; width?: number; align?: "left" | "right" }) => number) => void, issuer: Issuer) {
  const doc = new PDFDocument({ size: "LETTER", margin: 0, bufferPages: true, lang: { pt: "pt-BR", en: "en-US", es: "es-US" }[lang], info: { Title: tidy(title), Author: tidy(issuer.legalName) } });
  const parts: Buffer[] = [];
  const done = new Promise<Buffer>((ok, no) => { doc.on("data", (b: Buffer) => parts.push(b)); doc.on("end", () => ok(Buffer.concat(parts))); doc.on("error", no); });
  const text: Parameters<typeof draw>[1] = (s, x, y, o = {}) => {
    const width = o.width ?? 556 - x;
    const line = tidy(s);
    doc.font(!plain(line) ? wide(o.bold) : o.bold ? "Helvetica-Bold" : "Helvetica").fontSize(o.size ?? 10.5).fillColor(o.color ?? INK).text(line, x, y, { width, align: o.align, lineGap: 2 });
    return doc.y;
  };
  doc.rect(0, 0, 612, 196).fill(INK).image(await band(), 0, 0, { width: 612, height: 196 });
  doc.image(await mark(), 56, 34, { width: 58 });
  let y = text(issuer.legalName, 128, 40, { bold: true, size: 13, color: CREAM });
  y = text(issuer.address, 128, y + 1, { color: CREAM });
  if (issuer.ein) text(`EIN ${issuer.ein}`, 128, y + 1, { color: CREAM });
  text(title, 56, 130, { bold: true, size: 19, color: CREAM, width: 270 });
  text(total.label, 336, 116, { size: 9.5, color: CREAM, width: 220, align: "right" });
  text(total.sum, 306, 132, { bold: true, size: 31, color: CREAM, width: 250, align: "right" });
  draw(doc, text);
  const { count } = doc.bufferedPageRange();
  if (count > 1) for (let i = 0; i < count; i++) { doc.switchToPage(i); text(fill(DICT[lang].receipt.page, { n: i + 1, total: count }), 56, 748, { size: 9, color: SOFT, align: "right" }); }
  doc.end();
  return done;
}

export function receiptPdf(g: Gift, issuer: Issuer) {
  const t = DICT[g.lang].receipt, d = DICT[g.lang];
  const title = g.kind === "oferta" ? t.titleGift : t.titlePay;
  return paper(g.lang, title, { label: g.refunded ? t.net : t.total, sum: money(g.cents - g.refunded, g.lang) }, (doc, text) => {
    let y = 220;
    const note = g.state === "anulada" ? t.voided : g.state === "contestada" ? t.held : g.refunded ? t.corrected : "";
    if (note) y = text(note, 56, y, { bold: true, color: ACCENT }) + 6;
    const rows: [string, string][] = [[t.number, g.number], [t.date, giftDate(g.date, g.lang)], [t.from, g.name], [t.fund, g.fund], [t.way, t.ways[g.way as keyof typeof t.ways] ?? t.ways.outro], ...(g.rhythm === "once" ? [] : [[t.rhythm, d.give.rhythms[g.rhythm]] as [string, string]]), ...(g.refunded ? [[t.total, money(g.cents, g.lang)], [t.refunded, `-${money(g.refunded, g.lang)}`]] as [string, string][] : [])];
    for (const [k, v] of rows) {
      doc.moveTo(56, y).lineTo(556, y).lineWidth(0.7).strokeColor(LINE).stroke();
      text(k, 56, y + 10, { color: SOFT, width: 150 });
      y = Math.max(text(v, 214, y + 10, { bold: true }), y + 24) + 8;
    }
    doc.moveTo(56, y).lineTo(556, y).lineWidth(1.6).strokeColor(INK).stroke();
    y += 24;
    const legal = g.kind === "oferta" ? "legal" : "legalPay";
    y = text(t[legal], 56, y, { width: 440 });
    // The tax office reads English.
    if (g.lang !== "en") y = text(en.receipt[legal], 56, y + 6, { width: 440, color: SOFT });
    text(t.keep, 56, y + 14, { width: 440, color: SOFT });
  }, issuer);
}

/** One year of gifts. Payments for something received are left out, because they are not donations. */
export function yearPdf(year: number, name: string, gifts: Gift[], lang: Lang, issuer: Issuer) {
  const t = DICT[lang].receipt;
  const list = gifts.filter((g) => g.kind === "oferta" && net(g) > 0).sort((a, b) => a.date.localeCompare(b.date));
  const all = money(list.reduce((n, g) => n + net(g), 0), lang);
  return paper(lang, `${t.yearTitle} ${year}`, { label: fill(t.yearTotal, { year }), sum: all }, (doc, text) => {
    let y = 222;
    text(t.from, 56, y, { color: SOFT }); y = text(name, 214, y, { bold: true }) + 6;
    y += 14;
    const head = () => { text(t.date, 56, y, { size: 9, color: SOFT, width: 130 }); text(t.number, 190, y, { size: 9, color: SOFT, width: 100 }); text(t.fund, 300, y, { size: 9, color: SOFT, width: 140 }); text(t.total, 446, y, { size: 9, color: SOFT, width: 110, align: "right" }); y += 16; };
    head();
    if (!list.length) y = text(t.yearNone, 56, y + 6) + 8;
    for (const g of list) {
      if (y > 690) { doc.addPage(); y = 60; head(); }
      doc.moveTo(56, y).lineTo(556, y).lineWidth(0.5).strokeColor(LINE).stroke();
      const top = y + 7;
      const end = [text(giftDate(g.date, lang), 56, top, { size: 9.5, width: 130 }), text(g.number, 190, top, { size: 9.5, width: 105 }), text(g.fund, 300, top, { size: 9.5, width: 140 }), text(money(net(g), lang), 446, top, { size: 9.5, bold: true, width: 110, align: "right" })];
      y = Math.max(...end) + 5;
    }
    if (y > 610) { doc.addPage(); y = 60; }
    doc.moveTo(56, y).lineTo(556, y).lineWidth(1.6).strokeColor(INK).stroke();
    y = text(t.legal, 56, y + 18, { width: 440 });
    if (lang !== "en") y = text(en.receipt.legal, 56, y + 6, { width: 440, color: SOFT });
    y = text(t.yearNote, 56, y + 10, { width: 440, color: SOFT });
    text(t.keep, 56, y + 6, { width: 440, color: SOFT });
  }, issuer);
}
