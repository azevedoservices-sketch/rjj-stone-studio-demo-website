// The opening of the page. first.js puts the title card up before anything is drawn: the logo on the night blue.
// Then the card clears, the camera comes down from the stars to the house, the logo goes to its place in the bar and the words arrive.
// style.css holds the timing; this file only says when each part starts. Any scroll, touch or key ends it at once.
const TITLE = 800, LATEST = 2500, ROLL = 2900; // the card stays at least TITLE; pictures that are not here by LATEST are not waited for

export function openIntro(root, film) {
  const t0 = performance.now(); let state = 'title', timer = 0;
  const done = () => { if (state === 'done') return; state = 'done'; clearTimeout(timer); root.classList.remove('opening-go', 'opening-skip'); root.classList.add('opening-past'); film?.roll(0); };
  // `flat`: without the camera, when the film cannot play it here or its pictures are late. The house then simply comes closer.
  function go(flat) {
    if (state !== 'title') return; state = 'go';
    if (flat) { root.classList.add('opening-flat'); film?.roll(0); } else film.roll(ROLL);
    root.classList.add('opening-go'); timer = setTimeout(done, flat ? 3500 : ROLL + 1100);
  }
  function skip() {
    if (state === 'done' || root.classList.contains('opening-skip')) return;
    if (state === 'title') go(true);
    root.classList.add('opening-skip'); film?.hurry(); clearTimeout(timer); timer = setTimeout(done, 380);
    // everything that was on its way arrives ten times as fast, instead of jumping
    try { for (const a of document.getAnimations()) if (a.effect?.target?.closest?.('.bar, .cover, .hero, .line')) a.updatePlaybackRate(10); } catch { done(); }
  }
  function wait() {
    if (state !== 'title') return; const t = performance.now() - t0;
    if (t >= TITLE && film?.ready) go(false); else if (t >= LATEST || (t >= TITLE && !film?.rolls)) go(true); else requestAnimationFrame(wait);
  }
  for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, skip, { passive: true, capture: true });
  addEventListener('scroll', () => { if (scrollY > 6) skip(); }, { passive: true });
  // this file came so late that first.js already cleared the card: the words are arriving, so no camera shot now
  if (root.classList.contains('opening-go')) { state = 'go'; film?.roll(0); timer = setTimeout(done, 2600); }
  else if (scrollY > 6) skip(); else wait();
  return { get state() { return state; }, skip };
}
