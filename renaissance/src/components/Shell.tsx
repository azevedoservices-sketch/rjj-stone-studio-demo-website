import type { Site } from "@/lib/facts";
import { formatVenue } from "@/lib/format";
import { ARRIVAL, HOME, VISIT } from "@/lib/links";
import { Flag } from "./Flag";

export function PreviewBar({ site }: { site: Site }) {
  if (!site.preview) return null;
  return (
    <aside className="preview-bar" aria-label="Private preview" lang="en">
      <span>Private preview. {site.pending.length} items need confirmation.</span>
      <a href="/preview?sair=1">Leave preview</a>
    </aside>
  );
}

export function Header({ site, here }: { site: Site; here?: "home" | "visit" | "arrival" }) {
  return (
    <header className="header wrap">
      <a className="wordmark" href={HOME} aria-current={here === "home" ? "page" : undefined}>Renaissance Church</a>
      <nav aria-label="Principal">
        <a className="wide-only" href={site.youtube}>Mensagens</a>
        {here === "visit" && site.hasArrival ? (
          <a className="nav-strong" href={ARRIVAL}>Já cheguei</a>
        ) : (
          <a className="nav-strong" href={VISIT}>Primeira Visita</a>
        )}
      </nav>
    </header>
  );
}

export function Footer({ site }: { site: Site }) {
  const { venue } = site.schedule;
  return (
    <footer className="footer">
      <div className="footer-arc" aria-hidden="true" />
      <div className="wrap footer-body">
        <p className="footer-line">Um Lugar de Recomeços</p>
        <address>
          Renaissance Church<br />
          {venue ? formatVenue(venue) : site.city}
          <Flag show={site.unconfirmed.address} />
          {site.contact.value ? <a className="footer-call" href={site.contact.value.href}>{site.contact.value.label}</a> : null}
        </address>
        <nav aria-label="Rodapé">
          <a href={VISIT}>Primeira Visita</a>
          <a href={site.youtube}>YouTube</a>
          <a href={site.instagram}>Instagram</a>
          <a href={site.facebook}>Facebook</a>
        </nav>
      </div>
    </footer>
  );
}

/** Every page except the home page, which has its own opening. */
export function Shell({ site, here, children }: { site: Site; here?: "visit" | "arrival"; children: React.ReactNode }) {
  return (
    <>
      <PreviewBar site={site} />
      <div className="cap">
        <Header site={site} here={here} />
        <div className="cap-light" aria-hidden="true" />
      </div>
      <main>{children}</main>
      <Footer site={site} />
    </>
  );
}
