# RJJ site: fixed front-end files

Changed: index.html, studio-pro.html, operations.html, styles.css, pro.css, app.js, pro.js
Unchanged: controls.css, live-studio.js, operations.js, everything in assets/
Backend (/api/rjj/*) is not included and was not changed.

- Stone Studio Pro: every sample stone changes the full island; traced surfaces no longer show a tile seam.
- Concierge: answers several topics per question in English, Portuguese and Spanish; admits when it has no answer.
- Estimate: labelled "Example rates, not RJJ pricing". Rates live in `rateGuide` at the top of pro.js, and the starting rate is in studio-pro.html (`id="rate"`).
- Intro shortened from 5.8 s to 2.4 s plus fade. Real RJJ projects moved up, directly after Stone Studio.
- "Owner workspace" link removed from public footers. The page is still at /operations.html.
- Town/ZIP marked required; "Prepare estimate email" is now "Email it instead".
- Link previews and local business data added; text contrast and labels improved.
- Cloudflare's auto-injected script was removed from the HTML copies. The host adds it again itself.

At launch: replace the chatgpt.site address in index.html with RJJ's domain, add a canonical link,
remove "Private preview", and remove noindex in both the HTML and the server header.
