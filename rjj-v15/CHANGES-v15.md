# RJJ v15: real-time stone layer on top of v14

New: `web/light.js` (hero island, film dissolve, current section in the header), `web/sample.js` (3D sample, room view),
`web/light.css`, `web/assets/hero-stone-map.webp` (which hero pixels are stone, from the four aligned kitchen renders).
Changed: `web/index.html`, `web/app.js`, `web/live-studio.js`, `web/pro.css`. `pro.js` is untouched.

- No libraries, external services or new security permissions.
- Drawing stops when nothing is moving. Without WebGL 2, with Data Saver, or after a GPU failure, the v14 photographs are used.
- Reduced motion: stones still change, without animation. The film uses its v14 layout.
- "See it in your room" appears only in browsers that support Apple's AR viewer. The 96 x 36 x 36 in sample island is
  built on the device. OpenUSD validation passes; it still needs a check on a physical iPhone.
- A stone chosen on the hero pre-fills the next planner opening. Later planner edits win.

## Owner sign-in and Cloudflare

- The project desk opens with an owner key instead of the ChatGPT account headers. Sessions last 7 days, sit in an
  HttpOnly cookie, and end on the server at sign out. Changing the key signs out every device.
- Ten attempts per visitor every 15 minutes. Without a key of 20 or more characters and a salt, sign-in stays closed.
- Pages and images are served as files by Cloudflare. The worker went from 3.38 MB to about 27 KB.
- The `/api/rjj` routes and existing tables are unchanged. One table was added: `rjj_sessions`.
- Removed `.openai/hosting.json`. This version no longer runs on the ChatGPT host; use v14 there.

## Separate pages, Back and transitions

- The long homepage is now five pages: `/`, `/materials`, `/projects`, `/craft`, `/visit`. The build writes them from
  `web/index.html`; `data-page` on a section says where it belongs. Each address has its own title and opens directly.
- `web/router.js` moves between pages without a reload, using the browser's View Transitions where available.
  `web/pages.css` holds the page layouts. Reduced motion switches pages without animation.
- Back appears in the header and at the foot of every inner page. It returns to the same scroll position, closes an open
  window, steps back through the planner and through the tabs of Stone Studio Pro. The browser's Back does the same.
- Stone Studio Pro has the website's menu and Back button. The chosen stone still travels both ways.
- On phones and tablets the studio has the same drop-down menu as the other pages. Its sliders now have names for screen
  readers, and reading text is never below 12px.
- Projects opens photographs in a viewer with next, previous, arrow keys and swipe. The original post stays linked.
- The drawn map, which was not a real map, was replaced by the published opening hours and the directions link.
- Old links such as `/#studio` and `/#faq` open the page that now holds the section.
- Fixed: on phones the 3D sample covered the close button of the material window.

`node test-navigation.cjs http://127.0.0.1:3000 desktop` (or `phone`, `reduced`) walks the pages in a real browser. It
needs Playwright and a running `preview.mjs`. `/__qa` now waits for the drawing to arrive, so the three failures
noted in v14 are gone.

`python3 preview/build.py FOLDER` makes a stand-alone design preview that cannot send anything. It is not the website.
