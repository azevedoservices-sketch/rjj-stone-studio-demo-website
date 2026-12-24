# Renaissance Church

Phase 1: Portuguese home page, Primeira Visita and Já cheguei. Not deployed.

## Run

```
npm ci
npm run build
PREVIEW_SECRET=choose-one npm start      # http://localhost:3000/pt
```

Private preview: `/preview?chave=choose-one`. It shows unconfirmed information marked "Needs confirmation". The public
pages never receive that information, not even in their source.

## Confirm information

Everything the site says about the church is in `src/content/church.ts`. After the church confirms an item, change
`unconfirmed("...", value)` to `confirmed(value)`. Pages, calendar files, directions, invitations and search data follow.

To change one date only, add to `exceptions`:

```ts
{ serviceId: "domingo-manha", date: "2027-01-03", cancelled: true }
{ serviceId: "domingo-manha", date: "2027-01-03", start: "11:00" }
{ serviceId: "domingo-manha", date: "2027-01-03", venue: null }   // moved, new address not known yet
```

## Check

| Command | What it proves |
| --- | --- |
| `npm test` | Schedule, daylight saving, cancellations, every mix of missing information, no leaks |
| `npm run e2e` | Real browser at 360, 390, 768 and 1440px, including WCAG A/AA rules (needs a build) |
| `npm run perf` | Median of five slow 4G phone runs against the budgets (needs a running server) |
| `node scripts/shoot.mjs DIR` | Screenshots (needs a running server and `PREVIEW_SECRET`) |

## A copy to show in person

`node scripts/demo.mjs demo/index.html` (needs a running server) packs the three public pages into one file that opens
on any phone or computer. The next service stays current. It has no invitation links or calendar file, because those
need the real server.

## How it is built

- Next.js 16.5 App Router, React, strict TypeScript. Payload CMS 3.97 lists this Next.js version as supported, so a later
  phase can replace `src/content/church.ts` with database records of the same shape (`Church` in `src/lib/facts.ts`).
- `resolveChurch()` in `src/lib/facts.ts` is the only gate between unconfirmed information and the public.
- The opening is CSS only, driven by scrolling. Browsers without scroll timelines and visitors with reduced motion or
  data saving get a still composition.
- Page links are plain `<a>` so View Transitions and Speculation Rules can work; without them, links are ordinary links.
- `src/fonts/archivo.woff2` is Archivo (SIL Open Font License) reduced to Latin characters.
