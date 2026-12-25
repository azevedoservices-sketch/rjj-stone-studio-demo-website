import { pt } from "@/i18n/pt";
import type { Site } from "@/lib/facts";
import { fill, formatTime } from "@/lib/format";
import { href, LOCALE, type RouteKey } from "@/lib/routes";
import { Flag } from "./Flag";
import { Find } from "./Find";
import { findList } from "@/lib/find";
import { Menu } from "./Menu";
import { Tick, Wall } from "./Stage";

export type Here = { key: RouteKey | null; item?: string };
const LANG_NAMES = { pt: "Português", en: "English", es: "Español" };

/** Only pages with something real to show. Direct addresses follow the same rule. */
export function openPages(site: Site): RouteKey[] {
  const p = site.preview;
  const when: [RouteKey, boolean][] = [
    ["visit", true], ["arrival", site.hasArrival], ["messages", site.messages.length > 0], ["give", site.giving.visible], ["live", p || site.live !== null],
    ["community", p || site.community.length > 0], ["events", p || site.events.length > 0], ["connect", site.forms.connect.visible], ["prayer", site.forms.prayer.visible],
    ["about", site.about.value !== null], ["contact", true], ["privacy", p || site.forms.connect.visible || site.forms.prayer.visible || site.giving.visible],
  ];
  return when.flatMap(([k, ok]) => (ok ? [k] : []));
}

export function PreviewBar({ site }: { site: Site }) {
  if (!site.preview) return null;
  return (
    <aside className="preview-bar" aria-label="Prévia privada" lang="pt-BR">
      <span>Prévia privada. {site.pending.length} itens precisam de confirmação.</span>
      <a href="/preview?sair=1">Sair da prévia</a>
    </aside>
  );
}

function Languages({ site, here }: { site: Site; here: Here }) {
  if (site.languages.length < 2) return null;
  return (
    <nav className="langs" aria-label={site.t.language}>
      {site.languages.map((l) => (
        <a key={l} href={href(l, here.key ?? "home", here.item)} lang={LOCALE[l]} hrefLang={LOCALE[l]} aria-current={l === site.lang ? "true" : undefined}>
          {LANG_NAMES[l]}
        </a>
      ))}
    </nav>
  );
}

export function Header({ site, here, over }: { site: Site; here: Here; over?: boolean }) {
  const { t, lang, schedule } = site;
  const link = (key: RouteKey, extra = "") => <a key={key} className={extra} href={href(lang, key)} aria-current={here.key === key && !here.item ? "page" : undefined}>{t.nav[key]}</a>;
  const pages = openPages(site);
  return (
    <header className={`header wrap${over ? " header-over" : ""}`}>
      <a className="skip" href="#conteudo">{t.skip}</a>
      <a className="brand" href={href(lang, "home")} aria-current={here.key === "home" ? "page" : undefined}><img src="/logo.webp" alt="Renaissance Church" width={388} height={389} /></a>
      <div className="header-end">
        {site.live ? <a className="on-air" href={href(lang, "live")}>{t.live.on}</a> : null}
        <nav className="main-nav" aria-label={t.mainNav}>
          {link("messages", "wide-only")}
          {pages.includes("community") ? link("community", "wider-only") : null}
          {link("contact", "wider-only")}
          {here.key === "visit" && site.hasArrival ? link("arrival", "nav-strong") : link("visit", "wide-only")}
        </nav>
        {pages.includes("give") ? <a className="btn btn-give wide-only" href={href(lang, "give")} aria-current={here.key === "give" ? "page" : undefined}>{t.nav.give}</a> : null}
        <Find items={findList(site, pages)} t={t.find} close={t.close} />
        <Menu label={t.menu} close={t.close}>
          <nav aria-label={t.menu} className="menu-links">
            {(["home", ...pages] as RouteKey[]).filter((k) => k !== "privacy").map((k) => link(k))}
          </nav>
          <div className="menu-facts">
            {schedule.services.length ? <p><strong>{t.contact.hours}</strong><br />{schedule.services.map((s) => formatTime(s.start, lang)).join(" · ")}</p> : null}
            {schedule.venue ? <p>{schedule.venue.street}{schedule.venue.unit ? <>, {schedule.venue.unit}</> : null}<br /><a href={`${href(lang, "visit")}#como-chegar`}>{t.sunday.directions}</a></p> : null}
            {site.contact.value ? <p><a href={site.contact.value.href}>{fill(t.call, site.contact.value)}</a></p> : null}
          </div>
          <Languages site={site} here={here} />
        </Menu>
      </div>
    </header>
  );
}

/** The three things a visitor needs, always within reach of the thumb. */
export function MobileBar({ site }: { site: Site }) {
  const { t, lang } = site;
  return (
    <nav className="bar" aria-label={t.shortcuts}>
      <a href={href(lang, "visit")}>{t.bar.visit}</a>
      <a href={href(lang, "messages")}>{t.bar.watch}</a>
      {site.giving.visible ? <a href={href(lang, "give")}>{t.bar.give}</a> : site.contact.value ? <a href={site.contact.value.href}>{t.bar.call}</a> : null}
    </nav>
  );
}

export function Footer({ site, here }: { site: Site; here: Here }) {
  const { t, lang } = site;
  const { venue } = site.schedule;
  return (
    <footer className="footer">
      <div className="wrap footer-body">
        <address>
          <strong>Renaissance Church</strong><br />
          {venue ? <>{venue.street}{venue.unit ? <>, {venue.unit}</> : null}<br />{venue.city}</> : site.city}
          <Flag show={site.unconfirmed.address} />
          {site.contact.value ? <a className="footer-call" href={site.contact.value.href}>{fill(t.call, site.contact.value)}</a> : null}
        </address>
        <nav aria-label={t.footerNav} className="footer-links">
          {openPages(site).map((k) => <a key={k} href={href(lang, k)}>{t.nav[k]}</a>)}
        </nav>
        <div>
          <nav className="footer-links" aria-label={t.contact.social}>
            <a href={site.youtube}>YouTube</a>
            <a href={site.instagram}>Instagram</a>
            <a href={site.facebook}>Facebook</a>
          </nav>
          <Languages site={site} here={here} />
        </div>
      </div>
      <p className="wrap footer-mark script" lang="pt-BR">{pt.title.join(" ")}</p>
    </footer>
  );
}

/** Every page except the home page, which has its own opening. */
export function Shell({ site, here, tone, over, children }: { site: Site; here: Here; tone?: "dark"; over?: boolean; children: React.ReactNode }) {
  return (
    <>
      <PreviewBar site={site} />
      {/* A page that brings its own wall gets only the header, on top of it. */}
      {over ? <div className="header-anchor"><Header site={site} here={here} over /></div> : <div className={`cap${tone ? " cap-dark" : ""}`}>
        <Wall />
        <Tick />
        <Header site={site} here={here} />
      </div>}
      <main id="conteudo" className={tone ? "dark-page" : undefined}>{children}</main>
      <Footer site={site} here={here} />
      <MobileBar site={site} />
    </>
  );
}
