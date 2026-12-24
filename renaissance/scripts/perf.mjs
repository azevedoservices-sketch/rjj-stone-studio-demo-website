// Median of five Lighthouse mobile runs (slow 4G, 4x slower CPU) per page.
// Needs a running production server: npm run build && npm start
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:3000";
const chrome = await launch({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--no-sandbox"] });
const median = (a) => a.toSorted((x, y) => x - y)[Math.floor(a.length / 2)];
const budget = { LCP: 2500, CLS: 0.1, TBT: 200, jsKB: 180 };
let failed = false;
for (const path of process.argv[3]?.split(",") ?? ["/pt", "/pt/primeira-visita", "/pt/mensagens"]) {
  const runs = [];
  for (let i = 0; i < 5; i++) {
    const { lhr } = await lighthouse(base + path, { port: chrome.port, onlyCategories: ["performance"], logLevel: "error" });
    const a = lhr.audits;
    runs.push({
      LCP: a["largest-contentful-paint"].numericValue,
      CLS: a["cumulative-layout-shift"].numericValue,
      TBT: a["total-blocking-time"].numericValue,
      jsKB: a["network-requests"].details.items.filter((r) => r.resourceType === "Script").reduce((s, r) => s + r.transferSize, 0) / 1024,
      totalKB: a["total-byte-weight"].numericValue / 1024,
    });
  }
  for (const key of Object.keys(runs[0])) {
    const values = runs.map((r) => r[key]);
    const m = median(values);
    const verdict = key in budget ? (m <= budget[key] ? "PASS" : "FAIL") : "";
    failed ||= verdict === "FAIL";
    console.log(path.padEnd(22), key.padEnd(8), String(+m.toFixed(3)).padEnd(10), verdict, `[${values.map((v) => +v.toFixed(2)).join(", ")}]`);
  }
}
await chrome.kill();
process.exit(failed ? 1 : 0);
