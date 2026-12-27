// The whole page as one template. mode: 'preview' adds one footer link listing what the owners still have to supply, 'launch' leaves it out.
import { rows } from './rows.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// headings rise out of a line, one row after the other
const rise = (...l) => l.map((x) => `<span><b>${x}</b></span>`).join(' ');
export const tel = (s) => '+1' + s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

export const BEATS = [
  { id: 'frame', name: 'Frame', h: 'The frame', p: 'Everything hangs on this, and once the walls close nobody sees it again. Ask any builder for photos at this stage.', img: 'p17', cap: 'Our framing, on a new deck' },
  { id: 'weather', name: 'Weather layer', h: 'The weather layer', p: 'Sheathing, then housewrap, lapped so water always runs down and out. Siding gets the compliments. This keeps the wall dry.', img: 'p06', cap: 'Hardie plank going over the wrap' },
  { id: 'windows', name: 'Windows and doors', h: 'Windows and doors', p: 'The strips around each opening are flashing: sill first, then the sides, then the top. Skip it and nobody knows until the wall starts to rot.', img: 'p12', cap: 'An entry door we replaced' },
  { id: 'roof', name: 'Roof', h: 'The roof', p: 'In Colorado a roofing job starts with a written contract, and you get 72 hours to cancel it. That’s state law.', link: ['#check', 'See what else to check'] },
  { id: 'siding', name: 'Siding', h: 'The siding', p: 'Cedar, fiber cement or vinyl. We have put up all three.', img: 'p03', cap: 'Cedar clapboard we replaced' },
  { id: 'real', name: 'The real one', h: 'This one is real', p: 'Vertical tongue and groove cedar, put up one board at a time. The 3D model you just watched go up was measured from this photo.', link: ['#work', 'See all our work'] },
];

export const CHECKS = [
  ['Look up the business', 'Search the company name in the Secretary of State’s records. You want to see it listed and in good standing.', 'https://www.sos.state.co.us/biz/BusinessEntityCriteriaExt.do', 'Colorado business search', 'registration'],
  ['Ask for the local license', 'Colorado has no statewide general contractor license. Cities and counties issue their own, so ask which one covers your address, then call that building department to confirm. Denver doesn’t accept licenses from other counties or states.', 'https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Community-Planning-and-Development/Contractor-Licensing', 'Denver contractor licensing', 'licenses'],
  ['Get the insurance certificate', 'Have the insurance agent send it to you directly, with your name and address on it.', '', '', 'insurance'],
  ['Settle the permit', 'Ask who pulls it. In Denver, an uncovered deck 12 inches off the ground needs a zoning permit. At 30 inches it needs a building permit too.', 'https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Community-Planning-and-Development/Plan-Review-Permits-and-Inspections/Single-Family-and-Duplex-Projects/Residential-Decks', 'Denver deck permits', ''],
  ['Check the electrician and the plumber', 'The state licenses those two trades. Look each one up by name.', 'https://dora.colorado.gov/check-a-license', 'Colorado license lookup', ''],
  ['Read the roofing contract', 'For a home’s roof, state law requires a signed, written contract before work starts, with 72 hours to cancel and get your deposit back. A roofer can’t offer to cover your insurance deductible.', 'https://colorado.public.law/statutes/crs_6-22-103', 'Colorado law, C.R.S. 6-22-103', ''],
];

const KINDS = [['all', 'All'], ['siding', 'Siding and trim'], ['decks', 'Decks'], ['doors', 'Doors'], ['interior', 'Interior'], ['new', 'New buildings']];

export function owners(c) {
  const L = [];
  const add = (miss, id, t, d) => miss && L.push({ id, t, d });
  add(!c.phone, 'phone', 'Phone number', 'The current site has no number anywhere, so someone ready to hire can’t call.');
  add(!c.email, 'email', 'Email address', 'Quote requests need somewhere to go.');
  add(c.partners.some((p) => !p.name), 'names', 'Your names, and what each of you runs', 'People trust a person before a company. This is the strongest thing you can add.');
  add(!c.registration || !c.licenses || !c.insurance, 'papers', 'Business registration, local licenses, insurance', 'They go next to the matching checks. Denver doesn’t accept licenses from other states, so a Massachusetts one won’t count there. Leave out anything you don’t have yet.');
  add(!c.towns.length, 'towns', 'Towns you work in', 'The page only says Colorado. Naming towns also helps people find you on Google.');
  add(!c.photoPlaces, 'places', 'Where the photographed jobs were', 'If they were in Massachusetts, say so. It explains the trees and it’s honest.');
  add(!c.promises.approved, 'promises', 'The four promises', 'These are drafts, and they stay off the live site until you approve them. Keep only what you’ll do on every job.');
  add(Object.values(c.social).some((v) => !v), 'social', 'Facebook and Instagram links', 'On the current site they open the front page of Facebook and Instagram, not yours.');
  add(true, 'photos', 'Photos of a roof, a kitchen and a bathroom', 'You list all three and there isn’t a picture of any of them.');
  return L;
}

export function page(c, { mode, media, css, js, first = '' }) {
  const pv = mode === 'preview';
  const pic = (n, alt, sizes, o = {}) => `<img src="${media(`${n}-${o.w || 600}.webp`)}" srcset="${media(`${n}-${o.s || 600}.webp`)} ${o.s || 600}w, ${media(`${n}-1200.webp`)} 1200w" sizes="${sizes}" alt="${esc(alt)}" width="${o.iw || 1200}" height="${o.ih || 1600}"${o.eager ? '' : ' loading="lazy"'} decoding="async">`;
  const shape = (n) => ({ p00: 1017, p03: 900, p04: 900 })[n] || 1600;
  const list = owners(c);
  const people = c.partners.filter((p) => p.name);
  const area = c.towns.length ? `${c.towns.join(', ')} and nearby` : 'Colorado';
  const ld = { '@context': 'https://schema.org', '@type': 'GeneralContractor', name: 'Mass Builders', url: c.site + '/', logo: c.site + '/media/icon.png', image: c.site + '/media/og.jpg', description: 'Decks, siding, roofing, windows, doors and remodeling in Colorado.', areaServed: c.towns.length ? c.towns.map((t) => ({ '@type': 'City', name: t + ', CO' })) : { '@type': 'State', name: 'Colorado' }, ...(c.phone && { telephone: tel(c.phone) }), ...(c.email && { email: c.email }), ...(Object.values(c.social).some(Boolean) && { sameAs: Object.values(c.social).filter(Boolean) }) };
  const answer = { registration: c.registration, licenses: c.licenses, insurance: c.insurance };
  const promises = (pv || c.promises.approved) ? `
<section class="promise" id="promise" aria-labelledby="promise-h">
  <div class="wrap">
    <h2 class="rise" id="promise-h" data-in>${rise('What you get from us')}</h2>
    <dl>${c.promises.items.map(([t, d]) => `<div class="ruled" data-in><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
  </div>
</section>` : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mass Builders | Decks, siding and remodeling in Colorado</title>
<meta name="description" content="Two friends from Massachusetts building decks, siding, roofing and remodels across Colorado. See the work, check us out, sketch your deck, get a quote.">
${pv ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${c.site}/">`}
<meta name="theme-color" content="#021326">
<meta property="og:type" content="website"><meta property="og:title" content="Mass Builders | Built strong. Built to last."><meta property="og:description" content="Decks, siding, roofing and remodels in Colorado, by two friends who will show you what's behind the wall.">${pv ? '' : `<meta property="og:url" content="${c.site}/"><meta property="og:image" content="${c.site}/media/og.jpg"><meta name="twitter:card" content="summary_large_image">`}
<link rel="icon" href="${media('icon.png')}"><link rel="apple-touch-icon" href="${media('icon.png')}">
${first}
<link rel="preload" as="image" href="${media('still-0-w.webp')}" media="(min-aspect-ratio: 1/1)" fetchpriority="high"><link rel="preload" as="image" href="${media('still-0-t.webp')}" media="not all and (min-aspect-ratio: 1/1)" fetchpriority="high">
${css}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#about">Skip to who we are</a>
<div class="cover" aria-hidden="true"><i></i></div>
<header class="bar">
  <a class="brand" href="#top" aria-label="Mass Builders, top of the page"><img src="${media('mark.webp')}" alt="" width="492" height="225"><img src="${media('word.webp')}" alt="Mass Builders" width="625" height="132"></a>
  <nav id="nav" aria-label="Main"><a href="#about">About</a><a href="#check">Check us out</a><a href="#work">Work</a><a href="#deck">Sketch a deck</a><a href="#services">Services</a></nav>
  <div class="act">${c.phone ? `<a class="call" href="tel:${tel(c.phone)}">${esc(c.phone)}</a>` : ''}<a class="btn" href="#quote">Get a quote</a><button class="menu" type="button" aria-expanded="false" aria-controls="nav"><span>Menu</span></button></div>
</header>
<main id="top">

<section class="film still" aria-label="A house going up, layer by layer">
  <div class="stage">
    <div class="screen" aria-hidden="true">
      <picture><source media="(min-aspect-ratio: 1/1)" srcset="${media('still-0-w.webp')}"><img class="poster" src="${media('still-0-t.webp')}" alt="" width="1350" height="1800" fetchpriority="high"></picture>
      <canvas></canvas><img class="sharp" alt="">
      <div class="dim"></div><div class="real">${pic('p08', '', '(min-width:900px) 50vw, 100vw')}</div>
      <div class="flakes"><i></i><i></i></div>
      <div class="scrim"></div>
    </div>
    <div class="beats">
      <div class="beat hero on" id="start">
        <h1><span><b>Built strong.</b></span> <span><b>Built to last.</b></span></h1>
        <p>We’re two friends from Massachusetts who moved to Colorado to build. Decks, siding, roofing, windows, doors and full remodels.</p>
        <p class="go"><a class="btn" href="#quote">Get a quote</a><a class="quiet" href="#check">Check us out first</a></p>
      </div>
      ${BEATS.map((b, i) => `<article class="beat" id="${b.id}">
        ${i < 5 ? `<picture class="shot"><source media="(min-aspect-ratio: 1/1)" srcset="${media(`still-${i + 1}-w.webp`)}"><img src="${media(`still-${i + 1}-t.webp`)}" alt="Rendering of the building: ${b.name.toLowerCase()}" width="1350" height="1800" loading="lazy"></picture>` : `<div class="shot photo">${pic('p08', 'The finished cedar building, photographed on site', '90vw')}</div>`}
        <div class="words"><h2>${b.h}</h2>
        <p>${b.p}</p>
        ${b.link ? `<p><a class="quiet" href="${b.link[0]}">${b.link[1]}</a></p>` : ''}
        ${b.img ? `<figure>${pic(b.img, '', '96px', { ih: shape(b.img) })}<figcaption>${b.cap}</figcaption></figure>` : ''}</div>
      </article>`).join('\n      ')}
    </div>
    <div class="line"><div class="steps" role="group" aria-label="Go to a layer"><i></i>${BEATS.map((b) => `<button type="button"><span>${b.name}</span></button>`).join('')}</div><a class="quiet" href="#about">Skip the build</a></div>
  </div>
</section>

<section class="about" id="about" aria-labelledby="about-h">
  <figure class="us unveil" data-in>${pic('partners', 'The two partners behind Mass Builders, standing side by side in suits', '(min-width:900px) 50vw, 100vw', { w: 700, s: 700 })}</figure>
  <div class="say">
    <h2 class="side rise" id="about-h" data-in>${rise('Built on friendship.', 'Driven by purpose.')}</h2>
    <p class="big" data-in>Mass Builders started as two friends with the same idea: grow in construction, and do it together.</p>
    <p data-in>We were both raised in Massachusetts. We left everything familiar and put down roots in Colorado, for the work and for the life here. It was a leap of faith, and it shaped who we are and how we build.</p>
    <p data-in>We’re partners, problem solvers and craftsmen who care about our clients and our community.</p>
    ${people.length ? `<ul class="people" data-in>${people.map((p) => `<li><strong>${esc(p.name)}</strong>${p.role ? `<span>${esc(p.role)}</span>` : ''}</li>`).join('')}</ul>` : ''}
  </div>
  <div class="why" data-in>
    <h3>Why Colorado?</h3>
    <p>Early powder days, weekend hikes, and people who value community and hard work. It’s the same mindset we bring to the job.</p>
  </div>
  <figure class="ride unveil" data-in>${pic('snow', 'The same two friends in ski jackets and goggles in a snowy parking lot', '(min-width:900px) 42vw, 80vw', { w: 700, s: 700 })}</figure>
</section>

<section class="check" id="check" aria-labelledby="check-h">
  <div class="wrap">
    <div class="intro">
      <h2 class="side rise" id="check-h" data-in>${rise('We’re new here.', 'Check us.')}</h2>
      <p data-in>You don’t know us yet, so don’t take our word for it. These six checks work on any contractor in Colorado. Use them on us, and on whoever else is bidding.</p>
      <p class="tally" role="status"><b>0</b> of ${CHECKS.length} checked<i></i></p>
      <button class="quiet" type="button" id="copy-checks">Copy the list</button>
    </div>
    <ol>${CHECKS.map(([t, d, u, l, k], i) => `<li class="ruled" data-in>
      <label><input type="checkbox" id="c${i}"><span>${t}</span></label>
      <div><p>${d}</p>${u ? `<p><a href="${u}" target="_blank" rel="noopener">${l}</a></p>` : ''}${answer[k] ? `<p class="ours"><strong>Ours:</strong> ${esc(answer[k])}</p>` : ''}</div>
    </li>`).join('')}</ol>
    <p class="src">Links last opened in December 2026. Rules change, so confirm with your own city or county.</p>
  </div>
</section>
${promises}
<section class="work" id="work" aria-labelledby="work-h">
  <div class="wrap">
    <div class="head"><h2 class="rise" id="work-h" data-in>${rise('The work, up close')}</h2>
    <p class="big" data-in>Photos from our own jobs, some of them half finished. That’s when you can see how a thing is built.${c.photoPlaces ? ` ${esc(c.photoPlaces)}` : ''}</p></div>
    <div class="kinds" role="group" aria-label="Show">${KINDS.map(([k, n], i) => `<button type="button" data-k="${k}" aria-pressed="${i === 0}">${n}</button>`).join('')}</div>
    <ul class="jobs">${((wall) => c.projects.map((j, i) => `<li data-k="${j.k}" class="${wall[i]}" data-in><button type="button" data-job="${i}" aria-label="${esc(j.t)}, ${j.p.length} photo${j.p.length > 1 ? 's' : ''}, open">${pic(j.p[0], '', '(min-width:900px) 56vw, 92vw', { ih: shape(j.p[0]) })}</button><p>${esc(j.t)}${j.p.length > 1 ? ` <span>${j.p.length} photos</span>` : ''}</p></li>`).join(''))(rows(c.projects.length))}</ul>
  </div>
</section>

<section class="deck" id="deck" aria-labelledby="deck-h">
  <div class="wrap">
    <div class="intro"><h2 class="rise" id="deck-h" data-in>${rise('Sketch your deck')}</h2><p class="big" data-in>Set the size, turn it around, then send it with your quote request.</p></div>
    <div class="view">
      <img class="stand" src="${media('deck.webp')}" alt="" width="1200" height="900" loading="lazy">
      <canvas tabindex="0" role="img" aria-label="3D drawing of your deck. Use the arrow keys to turn it."></canvas>
      <span class="dim" data-d="width"></span><span class="dim" data-d="depth"></span><span class="dim" data-d="height"></span>
      <p class="hint">Drag to turn</p>
      <p class="nogl" hidden>This browser can’t draw the 3D view, so this is a picture of a 16 × 12 ft deck. The sizes and counts still work.</p>
      <button type="button" class="see" aria-pressed="false">See the framing</button>
    </div>
    <form class="knobs">
      ${[['width', 'Width', 8, 24, 1, 16], ['depth', 'Depth', 6, 16, 1, 12], ['height', 'Height off the ground', 6, 108, 2, 36]].map(([k, n, a, b, s, v]) => `<div class="range"><label for="d-${k}">${n}</label><output for="d-${k}" id="o-${k}"></output><input type="range" id="d-${k}" name="${k}" min="${a}" max="${b}" step="${s}" value="${v}"></div>`).join('')}
      ${[['board', 'Boards', [['cedar', 'Cedar'], ['grey', 'Grey'], ['walnut', 'Walnut']]], ['rail', 'Railing', [['white', 'White and black'], ['black', 'Black metal'], ['cable', 'Cable'], ['none', 'None']]], ['stairs', 'Stairs', [['left', 'Left'], ['middle', 'Middle'], ['right', 'Right'], ['none', 'None']]]].map(([k, n, o]) => `<fieldset><legend>${n}</legend>${o.map(([v, t], i) => `<label><input type="radio" id="${k}-${v}" name="${k}" value="${v}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</fieldset>`).join('')}
    </form>
    <div class="facts" aria-live="polite">
      <dl><div><dt>Deck area</dt><dd id="f-area"></dd></div><div><dt>Joists, 16 in. apart</dt><dd id="f-joists"></dd></div><div><dt>Decking</dt><dd id="f-boards"></dd></div><div><dt>Railing</dt><dd id="f-rail"></dd></div><div><dt>Stairs</dt><dd id="f-stairs"></dd></div><div><dt>Permit in Denver</dt><dd id="f-permit"></dd></div></dl>
      <p id="f-guard"></p>
      <a class="btn" href="#quote" id="send-deck">Add this deck to my quote</a>
      <p class="src">A planning sketch, not a construction drawing. Joist, beam and footing sizes depend on your site, snow load and local code. Permit heights are from <a href="${CHECKS[3][2]}" target="_blank" rel="noopener">Denver’s deck page</a>. Other cities differ.</p>
    </div>
  </div>
</section>

<section class="services" id="services" aria-labelledby="serv-h">
  <div class="wrap">
    <h2 class="rise" id="serv-h" data-in>${rise('What we take on')}</h2>
    ${Object.entries(c.services).map(([n, l]) => `<div class="col" data-in><h3 class="ruled">${n}</h3><ul>${l.map(([t, d], i) => `<li class="ruled" style="--i:${i + 1}"><a href="#quote" data-service="${esc(t)}"><strong>${esc(t)}</strong><span>${esc(d)}</span></a></li>`).join('')}</ul></div>`).join('')}
    <p class="big">Don’t see your project? Ask. There’s a good chance we can help.</p>
  </div>
</section>

<section class="quote" id="quote" aria-labelledby="quote-h">
  <div class="wrap">
    <div class="intro">
      <h2 class="side rise" id="quote-h" data-in>${rise('Tell us what', 'you want built')}</h2>
      <p class="big" data-in>A few lines is plenty. Rough sizes and what’s bothering you now are the most useful parts.</p>
      ${c.phone ? `<p class="reach"><a href="tel:${tel(c.phone)}">${esc(c.phone)}</a></p>` : ''}
      ${c.email ? `<p class="reach"><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p>` : ''}
      <p>Working across ${esc(area)}.</p>
    </div>
    <figure class="house" aria-hidden="true"><div class="pane"><img class="first" src="${media('still-1-w.webp')}" alt="" width="2400" height="1350" loading="lazy"><canvas></canvas><img class="sharp" alt=""><div class="photo">${pic('p08', '', '(min-width:900px) 40vw, 100vw')}</div></div><figcaption></figcaption></figure>
    <form id="ask" novalidate data-endpoint="${pv ? '' : esc(c.quoteEndpoint)}">
      <fieldset class="chips"><legend>What’s it about?</legend>${Object.values(c.services).flat().map(([t], i) => `<label><input type="checkbox" id="s${i}" name="service" value="${esc(t)}"><span>${esc(t)}</span></label>`).join('')}</fieldset>
      <div class="sketch" hidden><p></p><button type="button">Remove</button></div>
      <div class="f wide"><label for="q-msg">Your project</label><textarea id="q-msg" name="message" rows="4" maxlength="3000" required></textarea><p class="err" id="e-msg"></p></div>
      <div class="f"><label for="q-name">Name</label><input id="q-name" name="name" autocomplete="name" maxlength="100" required><p class="err" id="e-name"></p></div>
      <div class="f"><label for="q-place">Town or ZIP code</label><input id="q-place" name="place" autocomplete="postal-code" maxlength="120" required><p class="err" id="e-place"></p></div>
      <div class="f"><label for="q-phone">Phone</label><input id="q-phone" name="phone" type="tel" autocomplete="tel" maxlength="30"><p class="err" id="e-phone"></p></div>
      <div class="f"><label for="q-email">Email</label><input id="q-email" name="email" type="email" autocomplete="email" maxlength="160"><p class="err" id="e-email"></p></div>
      <p class="note wide">Phone or email, whichever you’d rather we use.</p>
      <div class="pot" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <button class="btn wide" type="submit">Send my request</button>
      <div class="said wide" role="status" tabindex="-1"></div>
    </form>
  </div>
</section>
</main>

<footer>
  <div class="wrap">
    <img src="${media('logo.webp')}" alt="Mass Builders. Built. Strong. Built for more." width="682" height="593" loading="lazy">
    <nav aria-label="Footer"><a href="#about">About</a><a href="#check">Check us out</a><a href="#work">Work</a><a href="#deck">Sketch a deck</a><a href="#services">Services</a><a href="#quote">Get a quote</a>${Object.entries(c.social).filter(([, v]) => v).map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener">${k}</a>`).join('')}</nav>
    <p class="legal">© 2026 Mass Builders. Serving ${esc(area)}.${pv ? ` <button type="button" class="todo" aria-haspopup="dialog">For the owners: ${list.length} things to supply before launch</button>` : ''}</p>
  </div>
</footer>

<dialog class="viewer" aria-labelledby="v-t"><div class="top"><p id="v-t"></p><button type="button" class="x" aria-label="Close">Close</button></div><div class="strip" tabindex="0" aria-label="Photos"></div><div class="nav"><button type="button" data-go="-1">Previous</button><span></span><button type="button" data-go="1">Next</button></div></dialog>
${pv ? `<dialog class="notes" aria-labelledby="n-t"><div class="top"><p id="n-t">Before this goes live</p><button type="button" class="x" aria-label="Close">Close</button></div><p>This list only exists in the preview. Everything else on the page comes from your current site, your photos, or the official pages it links to.</p><ol>${list.map((o) => `<li><strong>${esc(o.t)}</strong><span>${esc(o.d)}</span></li>`).join('')}</ol></dialog>` : ''}
<script type="application/json" id="jobs">${JSON.stringify(c.projects).replace(/</g, '\\u003c')}</script>
${js}
</body>
</html>`;
}
