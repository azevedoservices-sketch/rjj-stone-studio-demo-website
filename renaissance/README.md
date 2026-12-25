# Renaissance Church

Website and Portuguese admin for Renaissance Church, Marlborough, MA. Not deployed.

- Using the admin: [GUIA-ADMIN.md](GUIA-ADMIN.md)
- Where each fact came from: [VERIFICACAO.md](VERIFICACAO.md)

## Run without a database

```
npm ci
npm run build
PREVIEW_SECRET=choose-one npm start      # http://localhost:3000/pt
```

The site then reads `src/content/church.ts`. To publish something, change `unconfirmed("...", value)` to `confirmed(value)`.
There is no admin in this mode, and forms cannot be sent.

Private preview: `/preview?chave=choose-one`. It shows what still needs confirmation, and English and Spanish. The public
pages never receive that information, not even in their source.

## Run with the admin

Copy `.env.example` to `.env.local` and fill the admin section, then:

```
npm run migrate
ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed      # first time only
npm run build && npm start                            # /admin
```

From then on the church edits in `/admin`, and `church.ts` is not used.

Production also needs:

- **A timer** that calls `POST /tarefas` with `Authorization: Bearer $CRON_SECRET` every 15 minutes. It deletes expired
  prayer requests and retries emails. Without it, nothing is deleted.
- **A proxy in front that sets `x-forwarded-for`** (every common host does). Rate limits use its last entry.
- **A folder for `MEDIA_DIR`** that survives a deploy.
- `/saude` for an uptime monitor.

## Giving

Off until all of this is true: Stripe keys are set, and in **Página de ofertas** the legal name, the EIN and the box saying
the receipt text was checked are filled in, the page is switched on, and the privacy page is approved.

Setting up Stripe, in the church's own account (first in test mode, then again in live mode):

1. Put the secret key in `STRIPE_SECRET_KEY`.
2. Under Webhooks, add `https://SITE/stripe/aviso` with the six events listed in `.env.example`, and put its signing secret in
   `STRIPE_WEBHOOK_SECRET`.
3. Under Billing, open Customer portal: allow changing the card and cancelling. Donors manage repeating gifts there.
4. Apple Pay shows by itself on Stripe's page (once or repeating) when it is on under Payment methods. For donations, Apple first asks
   a US nonprofit for a Candid Seal of Transparency, so **keep Apple Pay off in Stripe until the church has it**. Then turn it on, tick
   the Apple Pay box in **Página de ofertas**, and try it on an iPhone. Test keys work with a real card in Wallet, without charging it.
   See https://developer.apple.com/apple-pay/nonprofits/ and https://docs.stripe.com/apple-pay.
   Links such as `/pagar/50` or `/pagar/50?destino=oferta&ritmo=month` go straight to Stripe's page. Apple Pay then needs one tap:
   Apple does not let any site open it alone.
5. Turn off Stripe's own receipt emails, so nobody gets two.
6. Give US$ 1, refund it, and check that the receipt corrects itself.

How it works: the donor pays on Stripe's page, so card numbers never reach this site. A notice from Stripe only says where to
look; the amount and the state are read again from Stripe before anything is written. Each payment is written once, however
many notices arrive. Refunds and disputes correct the receipt. Names and emails are encrypted with `DATA_KEY`: **losing that key
loses the donor names**, which the church must keep for its records.

Receipts wait in a line until email works (`SMTP_*`) and are retried by the `/tarefas` timer.

## Backup and restore

Back up daily, keep 14 days, and store the backups encrypted:

```
pg_dump --format=custom --file=church-$(date +%F).dump "$DATABASE_URI"
tar czf media-$(date +%F).tgz -C "$MEDIA_DIR" .
```

Keep `DATA_KEY` somewhere else. Without it, prayer requests and two-step codes in a backup cannot be read by anyone.

To restore, into an empty database:

```
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URI" church-DATE.dump
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://SITE/tarefas
```

The second line matters: a backup can bring back prayer requests that were already deleted, and it removes the expired
ones again. With 14 days of backups, encrypted text can exist up to 14 days longer than the 90 on the privacy page.

## Check

| Command | What it proves |
| --- | --- |
| `npm test` | Schedule, daylight saving, cancellations, every mix of missing information, no leaks |
| `npm run test:db` | Permissions, two-step login, encryption, deletion, duplicates, email failures, and the whole life of a gift: repeats, refunds, disputes, receipts (real PostgreSQL, emptied each run; a stand-in for Stripe) |
| `npm run e2e` | Real browser from 360 to 1920px, keyboard, WCAG A/AA rules (needs a build) |
| `npm run perf` | Median of five slow 4G phone runs against the budgets (needs a running server) |

## A copy to show in person

`node scripts/demo.mjs demo/index.html http://localhost:3000` packs the real pages into one file, with a button that shows
what is still to be confirmed. `node scripts/check-demo.mjs demo/index.html` walks through every page of it. Forms cannot be
sent from it, and photos that still need permission are left out.
`COM_POSTS=1` before both commands also packs the church posts in `private/fotos`: only for a file the owner keeps private.

## How it is built

- Next.js App Router, React, strict TypeScript, Tailwind, Payload CMS, PostgreSQL.
- `resolveChurch()` in `src/lib/facts.ts` is the only gate between unconfirmed information and the public.
- No script follows the scroll. What moves with it is CSS only (position, size, opacity), run by the browser: the five words
  fold, the covers turn. Where a browser has no scroll-driven animations, or the visitor asks for less motion, the same page is
  simply still.
- `src/lib/wall.ts` draws the stage wall with WebGL, one pixel per light (5 CSS pixels), so it is a very small picture. It runs
  in a background thread, starts after the page has loaded, draws 30 times a second and rests when it is out of sight. Without WebGL
  the still picture stays. `Kinetic.tsx` stretches the title's letters near the pointer.
- Giving: `Digits.tsx` rolls the poster digits (drawn by `scripts/art.mjs`), `Dial.tsx` is the ruler, `Paper.tsx` is the ticket
  used before paying, after paying and as the sample. The PDF (`src/cms/pdf.ts`) carries the same top.
- Search (`src/lib/find.ts`) runs in the page, over the same list of open pages the menu uses. `/` or Ctrl+K opens it.
- Moving between pages uses the browser's own view transitions. Browsers without them just open the page.
- `node scripts/art.mjs` draws the poster letters (`public/letras`, `src/art/title.json`) once, as files.
  `node scripts/og.mjs` draws the WhatsApp preview from them.
- `src/fonts/LiberationSans-*.ttf` (SIL Open Font License) sets names in the PDF receipts that the built-in PDF fonts cannot write.
- YouTube is contacted only after someone presses play.
- `src/fonts/archivo.woff2` is Archivo (SIL Open Font License) reduced to Latin characters.
