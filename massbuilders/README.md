# Mass Builders

A new website for Mass Builders, two friends from Massachusetts now building in Colorado. Scrolling the opening builds the house from their logo one layer at a time, at dawn in the mountains, until the picture turns into a photo of the real building.

The opening is a film of 121 finished pictures. Between two pictures the page draws the exact moment in between, so every bit of scroll moves the film and nothing steps. It does that by moving flat pictures along small maps of how the scene travels. Phones never calculate the 3D scene.

Next to the quote form the same house goes up one layer for each answer.

## Build

Needs Node 20 or newer.

```
npm ci
npm run build             # dist/ (preview site)
npm test                  # every check, about a minute and a half. Build first, and let nothing heavy run meanwhile
node build.mjs --launch   # launch/ (the live site)
```

- The preview has a link in the footer listing what the owners still have to supply. Its quote form sends nothing.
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
- `src/first.js` and `src/intro.js` the title card and what follows when the page opens: the logo on dark blue, then the camera comes down from the night sky to the house while the logo goes to its place in the bar. `first.js` is loaded before the page is drawn. Any scroll, touch or key ends it. No title card with Reduce Motion, after the back button, or when a link leads into the page
- `src/film.js` decides which moment of the opening to show: the opening shot, the pace, the glide to the next chapter, the text
- `src/player.js` draws that moment. It loads every 4th picture first and can already move smoothly with those. It uses the graphics chip (WebGL 2); without one, with a slow one, or when the chip gives up, it shows plain pictures with a short fade. On phones and large screens it plays the fine pictures (below) and keeps about 12 of them in memory at a time
- `src/house.js` the house next to the quote form. `src/filmdata.js` is written by `film/flow.py`
- `src/deck.js` the deck sketch in live 3D, `src/kit.js` its tools, `src/deckfacts.js` its counts. It loads only when someone reaches it and stops scrolling
- `src/media/` their logo and photos. The job photos are cropped, compressed and evenly toned (calmer blues and greens). The two photos of the owners are only cropped and compressed
- `src/media/film/` the film, small: all 121 pictures, `w` for wide screens, `t` for phones. For small panes and for devices that show plain pictures. `move-w.webp` and `move-t.webp` hold the maps
- `src/media/film/fine/` the film at twice that size (1260 × 1680 for phones, 2240 × 1260 for wide screens): every 2nd picture, and `wi12` to `wi02`, `ti12` to `ti02`, the opening shot. A phone has three dots for every point of the page, so the small film looked soft there
- `src/finedata.js` says which shapes have their whole fine film (written by `film/encode.py`). A shape that is not complete plays the small film
- `src/media/still-*-w.webp` and `still-*-t.webp` are the pictures people stop on, finer still, also used by the still version
- `src/media/deck.webp` stands in for the deck sketch where there is no 3D. After changing `deck.js`, build, run `node tests/deckpic.mjs`, and build again
- `src/fonts/` Archivo, with its licence
- `functions/api/quote.js` receives the quote form
- `tests/look.mjs` takes pictures of the page: `node tests/look.mjs <folder> 390x844 film`

People with Reduce Motion on, data saving on, or no JavaScript get the still version with the same words.

## Making the film again

Only needed when the building, the camera or the light changes. Everything is in `film/`:

- `house.mjs` the building, measured from photo `p08` with the camera in `cam.json` (average error 1.1 pixels)
- `land.py` mountains, snow and trees, `scene.py` materials, light, camera and timing (Blender's Cycles)
- `render.sh <work folder>` renders everything, about five hours on four cores: all 242 pictures small, every 2nd one and the opening shot at twice the size, then the maps and the files for the site. It can be stopped and started again
- `moves.py` measures in the 3D scene how far each spot travels between two pictures, `flow.py` turns that into the maps and sets the pace of the scroll
- `encode.py <work folder>` compresses them into `src/media/`. Build afterwards
- In `scene.py`, `LEAD` and `RISE` set the opening shot: 12 pictures before the film, how far up the camera looks at its start and how far back it stands

## Rules quoted on the page

Checked in December 2026. Look again once a year.

- Roofing contract, 72 hours to cancel, insurance deductible: [C.R.S. 6-22-103](https://colorado.public.law/statutes/crs_6-22-103) and [6-22-105](https://colorado.public.law/statutes/crs_6-22-105)
- Deck permits at 12 and 30 inches: [Denver](https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Community-Planning-and-Development/Plan-Review-Permits-and-Inspections/Single-Family-and-Duplex-Projects/Residential-Decks)
- Denver does not accept licenses from other counties or states: [Denver contractor licensing](https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Community-Planning-and-Development/Contractor-Licensing)
