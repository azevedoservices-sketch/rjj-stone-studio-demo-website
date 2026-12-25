/**
 * The showing copy (scripts/demo.mjs): the real pages of the site, in one file
 * that opens anywhere without a server. Nothing can be sent from it.
 */
import { Component, useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { church as all } from "@/content/church";
import { confirmed, resolveChurch, type Audience } from "@/lib/facts";
import { formatVenue } from "@/lib/format";
import { href, isLang, LOCALE, match, type Lang } from "@/lib/routes";
import { findGathering } from "@/lib/schedule";
import { Shell } from "@/components/Shell";
import { startAmount } from "@/lib/giving";
import { GivePage, MinePage, ReceiptPage } from "@/views/Give";
import { Home } from "@/views/Home";
import { Live, MessagePage, Messages } from "@/views/Messages";
import { AboutPage, CommunityPage, ConnectPage, ContactPage, EventsPage, PrayerPage, PrivacyPage } from "@/views/Pages";
import { Arrival, Visit } from "@/views/Visit";

// Photos that still need permission stay out of a file that gets passed around.
declare const DEMO_POSTS: boolean;
const church = { ...all, collage: DEMO_POSTS ? all.collage.map((f) => confirmed(f.value!)) : [], community: all.community.filter((f) => !JSON.stringify(f).includes("/reservado/")) };

/** Addresses are plain names, because that is all a page inside another page may keep: #pt--mensagens */
type Place = { path: string; anchor: string };
const encode = (to: string) => to.replace("?convite=", "__convite__").replace("?valor=", "__valor__").replace("#", "__em__").slice(1).replaceAll("/", "--");
const read = (): Place => { const [path, anchor = ""] = (location.hash.slice(1) || "pt").replace("__convite__", "?convite=").replace("__valor__", "?valor=").split("__em__"); return { path: `/${path.replaceAll("--", "/")}`, anchor }; };
const go = (to: string) => { const next = `#${encode(to)}`; if (location.hash === next) scrollTo({ top: 0 }); else location.hash = next; };
/** An ordinary link, because pop-up windows are refused in many places. */
const open = (url: string) => { const a = Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener" }); a.dataset.out = ""; document.body.append(a); a.click(); a.remove(); };

function Page({ path, audience, now }: { path: string; audience: Audience; now: Date }) {
  const url = new URL(path, "https://demo.invalid");
  const [first, ...rest] = url.pathname.split("/").filter(Boolean);
  const lang: Lang = isLang(first) ? first : "pt";
  const site = resolveChurch(church, audience, lang, now);
  // Shown so that the church can see it working. Nothing can be paid from this copy, and the page says so.
  if (DEMO_POSTS && !site.preview) Object.assign(site.giving, resolveChurch(church, "preview", lang, now).giving, { unconfirmed: false });
  const route = match(lang, rest);
  if (!route || !site.languages.includes(lang)) return <Missing audience={audience} />;
  const { key, item } = route;
  switch (key) {
    case "home": return <Home site={site} now={now} />;
    case "visit": return <Visit site={site} now={now} origin="" invite={url.searchParams.get("convite")} />;
    case "arrival": return <Arrival site={site} now={now} />;
    case "messages": return item ? <MessagePage site={site} slug={item} origin="" /> : <Messages site={site} />;
    case "live": return <Live site={site} />;
    case "events": return <EventsPage site={site} slug={item} />;
    case "community": return <CommunityPage site={site} />;
    case "connect": return <ConnectPage site={site} />;
    case "prayer": return <PrayerPage site={site} />;
    case "give": return <GivePage site={site} now={now} start={startAmount(url.searchParams.get("valor"))} />;
    case "receipt": return <ReceiptPage site={site} now={now} result="none" />;
    case "mine": return <MinePage site={site} mine={null} asked={false} />;
    case "about": return <AboutPage site={site} />;
    case "contact": return <ContactPage site={site} />;
    case "privacy": return <PrivacyPage site={site} />;
  }
}
function Missing({ audience }: { audience: Audience }) {
  const site = resolveChurch(church, audience);
  return <Shell site={site} here={{ key: null }}><div className="wrap page-intro"><h1>{site.t.notFound.title}</h1><p className="actions"><a className="button" href={href("pt", "home")}>{site.t.notFound.home}</a></p></div></Shell>;
}
class Guard extends Component<{ children: React.ReactNode; fallback: React.ReactNode }, { gone: boolean }> {
  state = { gone: false };
  static getDerivedStateFromError() { return { gone: true }; }
  render() { return this.state.gone ? this.props.fallback : this.props.children; }
}

function calendar(id: string, now: Date) {
  const g = findGathering(resolveChurch(church, "public").schedule, id, now);
  if (!g) return null;
  const url = new URL("https://calendar.google.com/calendar/render?action=TEMPLATE");
  const stamp = g.startsAt.replace(/[-:]|\.\d{3}/g, "");
  url.searchParams.set("text", "Culto na Renaissance Church");
  url.searchParams.set("dates", `${stamp}/${stamp}`);
  if (g.venue) url.searchParams.set("location", formatVenue(g.venue));
  return url.href;
}

function App() {
  const [place, setPlace] = useState(read);
  const [audience, setAudience] = useState<Audience>("public");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const moved = () => {
      const next = () => setPlace(read());
      if (!("startViewTransition" in document) || matchMedia("(prefers-reduced-motion: reduce)").matches) return next();
      const t = document.startViewTransition(() => flushSync(next));
      // A quick second click skips the first change. That is not an error.
      for (const p of [t.ready, t.finished]) p.catch(() => {});
    };
    const tick = setInterval(() => setNow(new Date()), 10 * 60_000);
    const click = (e: MouseEvent) => {
      const target = e.target as Element;
      // The file cannot hold a YouTube player, so play opens the video itself.
      if (target.closest(".play")) {
        e.preventDefault(); e.stopPropagation();
        const link = target.closest(".player")?.querySelector<HTMLAnchorElement>('a[href*="watch?v="]');
        if (link) open(link.href);
        return;
      }
      const a = target.closest("a");
      const to = a?.getAttribute("href");
      if (!a || !to || a.dataset.out !== undefined) return;
      if (to.startsWith("/preview")) { e.preventDefault(); setAudience("public"); if (!read().path.startsWith("/pt")) go("/pt"); }
      else if (to.startsWith("/calendario/")) { e.preventDefault(); const url = calendar(to.slice(12).split("?")[0], new Date()); if (url) open(url); }
      else if (to.startsWith("/")) { e.preventDefault(); go(to); }
      else if (to.startsWith("#")) { e.preventDefault(); document.querySelector(to)?.scrollIntoView(); }
      else if (to.startsWith("https://wa.me/")) {
        // This copy has no public address, so the invitation carries no link.
        const url = new URL(to);
        url.searchParams.set("text", url.searchParams.get("text")!.split("\n").slice(0, -1).join("\n"));
        e.preventDefault(); open(url.href);
      } else if (to.startsWith("https:")) { a.target = "_blank"; a.rel = "noopener"; }
    };
    addEventListener("hashchange", moved);
    document.addEventListener("click", click, true);
    return () => { removeEventListener("hashchange", moved); document.removeEventListener("click", click, true); clearInterval(tick); };
  }, []);
  useLayoutEffect(() => {
    document.querySelectorAll("dialog[open]").forEach((d) => (d as HTMLDialogElement).close());
    const target = place.anchor && document.getElementById(place.anchor);
    if (target) target.scrollIntoView(); else scrollTo({ top: 0, behavior: "instant" });
    const lang = place.path.slice(1, 3);
    document.documentElement.lang = isLang(lang) ? LOCALE[lang] : "pt-BR";
  }, [place, audience]);
  const preview = audience === "preview";
  return (
    <>
      <Guard key={`${place.path}${audience}`} fallback={<Missing audience={audience} />}><Page path={place.path} audience={audience} now={now} /></Guard>
      <button type="button" className="demo-switch" aria-pressed={preview} onClick={() => { if (preview && !place.path.startsWith("/pt")) go("/pt"); setAudience(preview ? "public" : "preview"); }}>
        {preview ? "Ver só o que é público" : "Ver o que falta confirmar"}
      </button>
    </>
  );
}
createRoot(document.getElementById("demo")!).render(<App />);
