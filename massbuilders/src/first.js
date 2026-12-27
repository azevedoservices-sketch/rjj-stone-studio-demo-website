// Runs before the page is drawn, so the title card is the first thing anyone sees. Kept apart and tiny for that reason.
// No title card for people who asked for less motion, who come back with the back button, or who arrive at a part of the page.
(function (root) {
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (location.hash || /[?&](still|nointro)\b/.test(location.search) || (nav && nav.type === 'back_forward') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('opening');
    // if the rest of the page never arrives, the card still clears
    setTimeout(function () { if (!root.classList.contains('opening-go') && !root.classList.contains('opening-past')) root.classList.add('opening-go', 'opening-flat'); }, 4200);
  } catch (e) { /* no title card then */ }
})(document.documentElement);
