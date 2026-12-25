# RJJ Marble & Granite | Handoff from Gui

> **Version 15 update, approved by Gui.** The owner sign-in was replaced and the project now targets Cloudflare.
> The sign-in is `worker/auth.js`, the setup is `wrangler.jsonc`, and the launch steps are in `DEPLOY.md`.
> Where the version 14 notes below describe hosting, login or `.openai/hosting.json`, this update takes precedence.
> Everything else still applies. Never trust `oai-*` headers: on any other host a visitor can write them.

The working baseline is published version 14 for RJJ Marble & Granite in Norwood, Massachusetts. The source commit is a8eb00c492899e73c6a76193b3b37c9579ded7ae. Older fix archives predate this version.

Home https://rjj-stone-studio.cosmiccove8193.chatgpt.site/
Stone Studio Pro https://rjj-stone-studio.cosmiccove8193.chatgpt.site/studio-pro.html

## Start here

Gui wants one issue handled at a time. Start with a read-only check of the quote flow. Report what you can verify, any blockers and your single highest priority recommendation. Wait for Gui to approve an edit. No live form submissions, deployment, or changes to access or hosting. Work on this copy only. Use fictional information for local testing.

## First acceptance test

1. Open Stone Studio Pro. Choose Black granite in Visualizer, then Request a quote.
2. Add a short note. Return to Visualizer and choose Calacatta-style marble.
3. Open Consultation directly, without requesting a quote a second time. The attached specification should show Calacatta-style marble and no granite. The separate note should still be there once. A changed specification should clear prior consent.
4. Check the local test inbox after a simulated submission. It should receive a single current marble request with the note. Run the sequence at desktop and phone widths. Report actual widths, results and any untested steps. Do not use the live form.
5. Separately check a same-tab reload. Structured sample selections should restore. Customer notes and uploaded images are separate from the stored selections. A custom photo or marked area may require reselection.

This is a regression check. Version 14 already contains logic to prevent stale specifications. Inspect web/pro.js around makeRequest, quoteBrief, syncRequestDetails, restoreQuote, and the requestForm submit handler. Check the distinction between a design quote and an estimate. An incomplete Other rate must never reuse a previous stone. Keep “Example rates, not RJJ pricing.” on estimates.

## Preserve the existing work

* Keep the short cinematic intro, dark stone and champagne palette, typography, custom controls and automatic scrolling waterfall island assembly with 45° miters. Respect reduced motion. No redesign, emoji arrows or generated photography. Use verified RJJ work for portfolio claims. Sample material previews are illustrative.
* Preserve the project planner, Concierge, visualization, estimates, consultation and tracking. Do not introduce external AI services or make promises about final pricing or appointment confirmation.
* Keep the noindex setting, “Private preview” label, security headers, owner access, login, backend, database, saved leads and /api/rjj routes unchanged. The preview label does not restrict public access.
* Reviews are a separate task. The current link is a general Maps search. Any future replacement needs the verified business profile and genuine sourced reviews. Never fabricate or extend quotes.
* For approved edits, preserve the relative paths. Return a unified diff or only the complete changed files in their original folders, with test results and remaining risks. Leave deployment to Gui in the original project. Do not overwrite a newer version without comparing it first.

## Local project for Claude Code

The original web/ and worker/ application files, assets, schema migrations and tests are included. This is an offline source copy. Git history, deployment ID, production configuration, generated dist/, customer records, uploaded slabs, account credentials and server secrets are excluded. The local .openai/hosting.json contains only the two binding names needed by the build script. The exported preview.mjs binds to 127.0.0.1 because its test server simulates an owner. Keep it private. Never deploy the local manifest, preview or QA pages.

Use macOS, Linux or WSL with Python 3 and Node 24. From the extracted folder containing this file, run the following commands in order. No package install is required.

```sh
python3 build-worker.py
node test-worker.mjs
node test-operations.mjs
node test-auth.mjs
node preview.mjs
```

The build recreates dist/ from web/ and worker/. After edits, stop the preview with Ctrl+C, rebuild and restart it. Keep edits out of dist/. The preview uses in-memory SQLite, temporary storage, mock identity and disabled live generation. Restarting clears test data. Passing local tests cannot verify production notifications, authentication or live customer records.

* http://127.0.0.1:3000/ opens the homepage.
* http://127.0.0.1:3000/studio-pro.html opens the visualizer.
* http://127.0.0.1:3000/__qa-pro?check=quote-delivery runs the isolated quote regression and checks the test inbox at 1440, 390 and 320 CSS pixels. Wait for all widths and inspect each issues list.
* http://127.0.0.1:3000/__layout?check=scroll checks the waterfall animation.
* /__qa and /__qa-pro contain the broader local browser checks. Viewport simulations are distinct from physical phone tests.

Website pages come from web/index.html with web/router.js and web/pages.css (see CHANGES-v15.md). Other website files include web/app.js, web/styles.css and web/atelier.css. Studio files include web/studio-pro.html, web/pro.js, web/pro.css and web/brief.js. Owner pages use web/operations.*. Worker logic is in worker/. The drizzle/ folder contains table definitions. Tests use synthetic fixtures. Do not use any test identity on a hosted site.
