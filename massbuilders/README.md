# Mass Builders

A new website for Mass Builders, two friends from Massachusetts now building in Colorado. The opening is their logo in 3D. Scrolling builds the house one layer at a time, then the model turns into a photo of the real building.

## Build

Needs Node 20 or newer.

```
npm ci
npm run build             # dist/ (preview site) and massbuilders-preview.html (the same in one file)
npm test                  # every check, about 30 seconds. Build first
node build.mjs --launch   # launch/ (the live site)
```

- The preview shows dashed gold notes where the owners still have to supply something, and the quote form sends nothing.
- The launch build leaves out every unanswered item. It stops if there is no phone or email.
- No build deletes files. When `dist/assets` or `launch/assets` collects old ones, empty the folder yourself and build again.

## What the owners fill in

Everything is in `content.json`.

| Setting | What it does |
| --- | --- |
| `phone`, `email` | At least one is needed to launch. The current site has neither |
| `partners` | Name and role of each owner, shown under their photo |
| `registration`, `licenses`, `insurance` | Shown next to the matching check in "We're new here. Check us." |
| `towns` | Where they work. Without it the page says Colorado |
| `photoPlaces` | One sentence saying where the photographed jobs were |
| `promises` | Four drafts. They stay off the live site until `approved` is `true` |
| `social` | Full addresses of their own Facebook and Instagram pages |

## Put it live

1. Fill in `content.json`, run the launch build, and get the owners' approval of the wording and photos.
2. Create a Cloudflare Pages project with `massbuilders` as its root, build command `node build.mjs --launch`, output folder `launch`. Cloudflare picks up `functions/` by itself.
3. Set up the quote form's email. It uses [Resend](https://resend.com), which has to verify the sending domain first. Add these to the Pages project:
   - `RESEND_API_KEY` (as a secret)
   - `QUOTE_TO`: where requests go
   - `QUOTE_FROM`: the sender, on the verified domain
4. Optional: a rate limiting binding named `LIMIT`, to slow down spam.
5. Send a real request through the form and check that it arrives. Until then, treat the form as unproven.
6. Point the domain at the project. Links to the old pages keep working (`_redirects`).

## Files

- `src/page.mjs` the page, `src/style.css` its looks, `src/main.js` what it does
- `src/film.js` the 3D opening, `src/deck.js` the deck sketch, `src/kit.js` what they share
- `src/cam.json` camera and building size, solved from photo `p08` (average error 1.1 pixels)
- `src/media/` their photos and logo, cropped and compressed only. `still-*.webp` are pictures of the opening, shown when 3D is off. After changing `film.js`, build, run `node tests/stills.mjs`, and build again
- `src/fonts/` Archivo, with its licence
- `functions/api/quote.js` receives the quote form
- `tests/look.mjs` takes pictures of the page: `node tests/look.mjs <folder> 390x844 film`

People with Reduce Motion on, no 3D support, data saving on, or no JavaScript get the still version with the same words.

## Rules quoted on the page

Checked in December 2026. Look again once a year.

- Roofing contract, 72 hours to cancel, insurance deductible: [C.R.S. 6-22-103](https://colorado.public.law/statutes/crs_6-22-103) and [6-22-105](https://colorado.public.law/statutes/crs_6-22-105)
- Deck permits at 12 and 30 inches: [Denver](https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Community-Planning-and-Development/Plan-Review-Permits-and-Inspections/Single-Family-and-Duplex-Projects/Residential-Decks)
- Denver does not accept licenses from other counties or states: [Denver contractor licensing](https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Community-Planning-and-Development/Contractor-Licensing)
