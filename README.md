# Demo websites

Two separate demo websites. Both are front-end demos: no payment is taken and no order reaches a kitchen.

| Folder | What it is |
| --- | --- |
| `rjj/` | RJJ Marble and Granite: the improved front end. Its backend (`/api/rjj/*`) is not included. See `rjj/CHANGES.md`. |
| `classicpizza/` | Classic Pizza: the approved page, its opening film, and version 2. |

## Classic Pizza

- `classic-pizza-demo.html`: the approved page, in one file. Do not edit it by hand.
- `src/`: source of the approved page
- `intro/`: the opening film, shared by the approved page and version 2. Finished films are in `intro/film/`
- `v2/`: version 2, with its pictures in `v2/site/media/`
- `film/`: 3D scene scripts and high quality film masters (`film/master/`)
- `assets/`: the restaurant's logo and photos, used with the owner's permission
- `fonts/`: Shrikhand and DM Sans, with their licences

### Build

Needs Python 3 with Pillow.

```
cd classicpizza
python3 v2/build.py && python3 v2/build_intro.py   # version 2, ready to upload in v2/dist
python3 intro/build_intro.py                       # approved page with the film, in intro/dist
python3 src/build.py /tmp/approved.html            # approved page
```

### Test

Needs Node with `playwright` and `axe-core`. Run from `classicpizza` after building version 2.

```
node v2/tests/real.js v2/dist/                       # does the film start: weak signal, Low Power Mode, refresh, Reduce Motion
node v2/tests/cit_v2.js skip,gates,fail,a11y,shift   # skip, failures and accessibility of the film
node v2/tests/lock_v2.js 390x844,1440x900            # film to page hand-off
node v2/tests/v2test.js menu,lang,still,sizes        # menu, English and Portuguese, screen sizes
```

Put `DIST=intro/dist` in front of `cit_v2.js` or `lock_v2.js` to test the approved page with the film instead of version 2.
`node v2/tests/cit_v2.js same` proves that page is the approved one plus the film and nothing else.

`wk_v2.js` and `wkwalk.js` also need WebKitGTK's MiniBrowser.

### Rendering again

The pictures and films are already rendered, so this is only needed to change the 3D scenes. The scripts in `film/` and
`v2/render/` need Blender's Python module and the free 3D files they name, placed in `film/3d/`. The raw frames are not kept here.
