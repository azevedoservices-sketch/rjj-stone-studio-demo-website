/* Runs first, in the head: decides how the opening film starts and begins downloading it straight away.
   If anything here fails, the normal site shows. */
(() => {
  try {
    const c = navigator.connection || {},
      nav = ((performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {}).type,
      h = location.hash;
    // the film plays every time the site is opened or refreshed. It stays out of the way of a link to one section, the Back button, and data saver
    if (
      (h.length > 1 && h != "#top" && h != "#intro" && nav != "reload") ||
      nav == "back_forward" ||
      c.saveData ||
      /2g/.test(c.effectiveType || "")
    )
      return;
    const v = document.createElement("video");
    if (!v.canPlayType) return;
    if (h) history.replaceState(null, "", location.pathname + location.search);
    // with Reduce Motion on, a calmer cut plays: steady shots, no flying camera
    const k = innerWidth >= innerHeight ? "wide" : "tall",
      calm = matchMedia("(prefers-reduced-motion:reduce)").matches,
      u =
        "intro-" +
        k +
        (calm ? "-calm" : "") +
        (v.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"') ? ".mp4" : ".webm");
    // iPhones and Safari only stream from servers that can send a film in pieces, so there it is downloaded whole. Everywhere else it starts while still arriving
    const stream = !("webkitPresentationMode" in v);
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
      addEventListener(
        "pagehide",
        () => {
          history.scrollRestoration = "auto";
        },
        { once: true },
      );
    }
    const a = window.AbortController ? new AbortController() : null,
      get = () => {
        const r = fetch(u, a ? { signal: a.signal } : {});
        r.catch(() => {});
        return r;
      };
    const i = new Image();
    i.fetchPriority = "high";
    i.src = "intro-" + k + ".jpg";
    window.cpFilm = { k, u, a, stream, get, r: stream ? null : get() };
    window.cpi = true;
    document.documentElement.classList.add("cpi");
  } catch (e) {}
})();
