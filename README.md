# Demo websites

Two separate websites. Neither takes payment itself. Classic Pizza version 2 sends customers to the restaurant's own online ordering or phone.

| Folder | What it is |
| --- | --- |
| `rjj/` | RJJ Marble and Granite: the improved front end. Its backend (`/api/rjj/*`) is not included. See `rjj/CHANGES.md`. |
| `classicpizza/` | Classic Pizza: the approved page, its opening film, and version 2. |

## Classic Pizza

- `classic-pizza-demo.html`: the approved page, in one file. Do not edit it by hand.
- `src/`: source of the approved page
- `intro/`: the opening film, shared by the approved page and version 2. Finished films are in `intro/film/`. It always starts by itself: as a video where that is allowed, drawn by the page (`reel.js`) where it is not, with its sound from a small file of its own (`sound.js`). The `-calm` films are for people with Reduce Motion on (`film/finish_calm.sh`)
- `v2/`: version 2. `page.html` is the page, `style.css` its looks, `app.js` what it does, `words.json` every word in English and Portuguese, `art/menu.json` the menu. Its pictures are in `v2/site/media/`
- `film/`: 3D scene scripts and high quality film masters (`film/master/`)
- `assets/`: the restaurant's logo and photos, used with the owner's permission
- `fonts/`: Shrikhand and DM Sans, with their licences

### Build

Needs Python 3 with Pillow.

```
cd classicpizza
python3 v2/build.py && python3 v2/build_intro.py   # version 2: v2/dist is the preview, v2/launch is the live site
python3 intro/build_intro.py                       # approved page with the film, in intro/dist
python3 src/build.py /tmp/approved.html            # approved page
```

### Put version 2 live

1. Get the owner's approval of the wording, prices, photos and holiday hours.
2. Build it. If the address is not `https://classicpizza1.com`, put it in front: `SITE=https://example.com python3 v2/build_intro.py`
3. Upload everything inside `v2/launch` to the host. `_headers` holds the security and caching rules for Netlify and Cloudflare Pages.
4. Point the domain at the host. Until then the current website keeps working.

`v2/launch` can be found by search engines and has no preview note. `v2/dist` asks search engines to stay away.

What changes over time, all near the top of `v2/app.js`: `HOURS` weekly hours, `SPECIAL_DAYS` days with their own hours, `PRICE`
topping prices. The menu is `v2/art/menu.json`, the words are `v2/words.json`. The build stops if a word is missing in one language.
A holiday that is not in `SPECIAL_DAYS` shows "Call first", never "Open".

### Many visitors at once

There is no server program and no database: every visitor gets the same plain files, so the host's network does all the work.
A first visit is about 6 MB (half of it the film), a return visit almost nothing. Pick a host that does not cap or pause on traffic.
December 2026: Cloudflare Pages lists requests for plain files as free and unlimited; Netlify's free plan has 300 credits a month at
20 per GB, which is roughly 2,500 first visits, and then pauses the site. Check both again before launch.

Ordering happens on the restaurant's FoodTec pages. The bag does not carry over; that needs FoodTec's cooperation.

### Test

Needs Node with `playwright` and `axe-core`. Run from `classicpizza` after building version 2.

```
node v2/tests/real.js v2/dist/                       # does the film start: weak signal, Low Power Mode, refresh, Reduce Motion
node v2/tests/own.js safari                          # the film starts by itself where a phone refuses videos, nobody is asked to tap, sound stays with the picture
python3 v2/tests/own_match.py safari_refused          # and shows the right picture at the right moment (run after own.js)
node v2/tests/cit_v2.js skip,gates,fail,a11y,shift   # skip, failures and accessibility of the film
node v2/tests/lock_v2.js 390x844,1440x900            # film to page hand-off
node v2/tests/v2test.js order,price,menu,lang,sizes  # bag, prices, menu, English and Portuguese, screen sizes
node v2/tests/small.js                               # small pizza: weak signal, lost signal, failed pictures
node v2/tests/saved.js                               # damaged or outdated saved bags never break the page
node v2/tests/hours.js                               # Open sign on normal days and holidays
node v2/tests/tidy.js                                # every screenful on 16 screens: overlaps, cut words, see-through photos
node v2/tests/monkey.js                              # random taps in a locked-down frame
node v2/tests/launch.js                              # v2/launch served with its security rules
node v2/tests/pull.js                                # the cheese pull: drag, snap, keyboard, Reduce Motion, pictures that do not arrive
node v2/tests/touch.js                               # real finger gestures: scrolling from the pizza, taps, double taps, tabs
node v2/tests/layout.js                              # ten screens, both languages: every visible flaw found so far
node v2/tests/wkbag.js name 393 760                  # Safari's engine: bag, builder, receipts
```

Put `DIST=intro/dist` in front of `cit_v2.js` or `lock_v2.js` to test the approved page with the film instead of version 2.
`node v2/tests/cit_v2.js same` proves that page is the approved one plus the film and nothing else.

`wk_v2.js` and `wkwalk.js` also need WebKitGTK's MiniBrowser.

### Rendering again

The pictures and films are already rendered, so this is only needed to change the 3D scenes. The scripts in `film/` and
`v2/render/` need Blender's Python module and the free 3D files they name, placed in `film/3d/`. The raw frames are not kept here.
The chef is made in this order: `chef_build.py`, `chef_dress.py`, then `hand.py export` (closes the hand round the peel).

When only the pizza's picture changes, `film/pizza.sh tall` and `film/pizza.sh wide` redraw just the pizza and the pan in every frame.

The homepage pizza and its pulled cheese (`hero.webp`, `pull.webp`, `art/hero-small.webp`) are made in `v2/render/hero/`: `pan.py` renders the
steel pan, `make.py` turns the site's first pizza picture into a photographic one with a picture model that runs on your own computer (FLUX.2 klein
base 4B, Apache 2.0, not included), with the restaurant's own photo as the example of the real food, and `layers.py` cuts the result into the parts the page moves.
So this is a realistic picture of their pizza, not a photograph of it. A real photo from straight above would be better still.
After a change, `film/prep_photo.py` puts the same pizza into the opening film, and frames 41 to 141 need rendering again (`film/fly.sh`, then `film/finish_fly.sh` and `film/finish_calm.sh`).
