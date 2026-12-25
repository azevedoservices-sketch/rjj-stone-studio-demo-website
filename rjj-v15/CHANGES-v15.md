# RJJ v15: real-time stone layer on top of v14

New: `web/light.js` (hero island, film dissolve, current section in the header), `web/sample.js` (3D sample, room view),
`web/light.css`, `web/assets/hero-stone-map.webp` (which hero pixels are stone, from the four aligned kitchen renders).
Changed: `web/index.html`, `web/app.js`, `web/live-studio.js`, `web/pro.css`. Worker, database, routes and `pro.js` are untouched.

- No libraries, external services or new security permissions.
- Drawing stops when nothing is moving. Without WebGL 2, with Data Saver, or after a GPU failure, the v14 photographs are used.
- Reduced motion: stones still change, without animation. The film uses its v14 layout.
- "See it in your room" appears only in browsers that support Apple's AR viewer. The 96 x 36 x 36 in sample island is
  built on the device. OpenUSD validation passes; it still needs a check on a physical iPhone.
- A stone chosen on the hero pre-fills the next planner opening. Later planner edits win.

Known: in `/__qa`, "drawing 1", "drawing 2" and "detail shortcut opens Fabricate" fail on v14 as well. The test reads the
drawing before the smooth scroll arrives. `/__layout?check=scroll` covers the same behaviour and passes.
