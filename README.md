# Demo websites

Three separate websites. None takes payment itself. Classic Pizza version 2 sends customers to the restaurant's own online ordering or phone.

| Folder | What it is |
| --- | --- |
| `rjj/` | RJJ Marble and Granite: the improved front end. Its backend (`/api/rjj/*`) is not included. See `rjj/CHANGES.md`. |
| `classicpizza/` | Classic Pizza: the approved page, its opening film, and version 2. |
| `villaprime/` | Villa Prime (bar and live music, 85 Hollis St, Framingham): a concept proposal where the visitor works the house lights. See the end of this file. |

## Classic Pizza

- `classic-pizza-demo.html`: the approved page, in one file. Do not edit it by hand.
- `src/`: source of the approved page
- `intro/`: the player of the opening film, for the approved page and version 2. The approved page's film is in `intro/film/`, version 2's in `v2/film/`. It always starts by itself: as a video where that is allowed, drawn by the page (`reel.js`) where it is not, with its sound from a small file of its own (`sound.js`). The `-calm` films are for people with Reduce Motion on
- `v2/`: version 2. `page.html` is the page, `style.css` its looks, `app.js` what it does, `pull.js` the slice and its melted cheese, `words.json` every word in English and Portuguese, `art/menu.json` the menu. Its pictures are in `v2/site/media/`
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
node v2/tests/own.js safari                          # the film plays to the end where a phone refuses, freezes or pauses videos; nobody is asked to tap
xvfb-run -a -s "-screen 0 1700x1100x24" node v2/tests/own.js chrome  # the same in Chrome's engine (ELECTRON=its folder)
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
node v2/tests/pull.js                                # the cheese pull: drag, snap, keyboard, Reduce Motion, a locked frame, no 3D drawing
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

The approved page's film: `film/fly.sh`, then `film/finish_fly.sh` and `film/finish_calm.sh`. When only the pizza's picture changes,
`film/pizza.sh tall` and `film/pizza.sh wide` redraw just the pizza and the pan in every frame.

Version 2's film uses the first two seconds of that one (the street, the doors, the kitchen). Then come a photograph of the pizza at the oven
(`film/oven_shot.py`) and the cheese pull, drawn with the homepage's own code (`film/pull_shot.js`), so its last picture is the homepage itself.
`film/finish_pull.sh tall` and `film/finish_pull.sh wide` make all of it, once the frames of the first film are there. Run them again when the homepage's pizza changes.

### The homepage pizza

The pizza is one photograph-like picture, cut into parts that move: the room, the lifted slice and ten strands of cheese.
`v2/render/hero/layers.py` cuts them out of the two pictures in `v2/render/hero/source/` into `v2/art/` (about 15 seconds; no 3D software
needed). The build also saves them as text in small scripts (`media/pull.js`): 3D drawing may use those wherever the page is shown, even
inside a locked frame. `v2/pull.js` draws them with depth, stretches the cheese and lets it snap.

The two pictures and the one at the oven (`film/oven/`) were made with a picture model that ran on our own computer (FLUX.2 klein base 4B, Apache 2.0), with the
restaurant's own photo of this pizza as the example. What it was asked for is in `v2/render/hero/source/prompts.json`. So this is a realistic picture of
their pizza, not a photograph of it, and the owner should approve it. A real photo or a ten-second phone video of a slice being lifted would be better still.

## Villa Prime

A concept proposal, not the venue's official site, and the page says so. The venue is still being renovated and has announced no
opening date (checked December 2026), so the page opens in "date to be announced" and never shows a date nobody set.

The idea: the house is rendered in 3D once per light circuit (sign, two stage washes, LED strips, bar, house lights), and the page
adds those pictures together live. Six faders, colours for three circuits and five scenes re-light the room as it would really
look, because light adds up. Scrolling walks through the stage, the bar, the lounge and the hall.

- `site/`: the whole site, plain files, no build step. `index.html`, `css/style.css`, `js/` and `media/`
  - `js/stage.js` the live picture (WebGL), `js/desk.js` the lighting desk, `js/sound.js` the sound check
  - `js/looks.js` circuits, colours, scenes and the sample week; `js/words.js` every word in Portuguese, Spanish and English, and the menu
  - `js/book.js` floor plan and table requests, `js/vip.js` VIP list and pass, `js/panel.js` the house panel, `js/store.js` what is kept on the device,
    `js/form.js` sending a form, `js/save.js` saving a file and copying text
  - `js/data.js` is written by `render/post.py`. Do not edit it by hand
  - `js/vendor/qrcode.js` (MIT) draws the pass's code; `fonts/` holds Archivo and DM Mono with their licences
- `render/`: the 3D house. `scene.py` builds it, `render.py` renders each circuit by itself, `post.py` turns the results into the site's pictures
- `tests/check.js`: the checks. `tests/shot.js` and `tests/states.js` take pictures of the page for review

### See it

```
cd villaprime
python3 -m http.server 8765 -d site      # then open http://localhost:8765
```

### Render the house again

Needs Blender's Python module (`pip install bpy`), NumPy and Pillow. About an hour and a quarter on 4 processor cores.

```
cd villaprime/render
OUT=final python3 render.py hero palco               # the stage, 1440 x 960
OUT=final python3 render.py tall palcotall           # the stage again, upright, for phones, 960 x 1440
OUT=final python3 render.py room bar,lounge,salao    # the other rooms, 1200 x 800
python3 post.py final all site                       # pictures to site/media, their data to site/js/data.js
python3 post.py final palco preview casa,latina      # or just look at a scene: out/preview/
```

A scene in `post.py` (`LOOKS`) must match `site/js/looks.js`, so the still pictures show what the live picture shows.

### Test

Needs Node with `playwright` and `axe-core`.

```
node villaprime/tests/check.js     # 61 checks: words in three languages, desk, nights, rooms, requests, VIP pass, house panel,
                                   # no WebGL, failed pictures, Reduce Motion, refused or damaged storage, a locked-down frame,
                                   # clock changes, six screen sizes, accessibility
```

### What is real and what is an example

- Real: the address, the Instagram account, the lighting maths, every control on the page.
- Examples, to be replaced by the house: the 3D rooms (the real ones are being built), the floor plan, the menu, the weekly programme.
- The VIP list and table requests are kept only in the visitor's browser. Nothing is sent anywhere. The house panel (footer) shows
  what that browser holds, sets the opening date and the house's WhatsApp number, and has no login. It is there to show the idea.
- A request opens in WhatsApp only after the house's number is entered in the panel. Until then the page says so and offers a copy.

### Before it goes live

1. The owner's approval of name, logo use, wording, menu, programme and floor plan, and photos of the finished house.
2. A place to keep the VIP list and requests (a small database with a login for the house), consent wording checked for US text
   message rules, and a privacy page.
3. The opening date, hours and WhatsApp number as fixed settings instead of the demo panel.
4. Remove the proposal note, add the real address of the site for search engines and sharing, and choose a host.
