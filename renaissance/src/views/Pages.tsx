import { notFound } from "next/navigation";
import { Flag } from "@/components/Flag";
import { ConnectForm, PrayerForm } from "@/components/Forms";
import { Shell } from "@/components/Shell";
import type { Site } from "@/lib/facts";
import { fill, formatInstant, formatTime } from "@/lib/format";
import { href } from "@/lib/routes";
import { Community, People } from "./sections";

export function PrayerPage({ site }: { site: Site }) {
  const { t, forms } = site;
  if (!forms.prayer.visible) notFound();
  return (
    <Shell site={site} here={{ key: "prayer" }}>
      <div className="wrap quiet">
        <h1>{t.prayer.title}</h1>
        <p className="quiet-lead">{t.prayer.lead}</p>
        <Flag show={forms.prayer.unconfirmed} need="Aprovar o texto de privacidade e definir quem lê os pedidos" />
        <PrayerForm t={t} lang={site.lang} works={forms.prayer.works} />
        <noscript><p>{t.form.noscript}</p></noscript>
        <div className="quiet-notes">
          <p>{t.prayer.who} {fill(t.prayer.retention, { n: site.retentionDays })}</p>
          <p><strong>{t.prayer.emergency}</strong></p>
          <p><a href="tel:911">911</a> <a href="tel:988">988</a></p>
        </div>
      </div>
    </Shell>
  );
}

export function ConnectPage({ site }: { site: Site }) {
  const { t, lang, forms } = site;
  if (!forms.connect.visible) notFound();
  return (
    <Shell site={site} here={{ key: "connect" }}>
      <div className="wrap page-intro form-page">
        <div><h1>{t.connect.title}</h1><p className="lead">{t.connect.lead}</p><Flag show={forms.connect.unconfirmed} need="Aprovar o texto de privacidade e definir quem responde" /></div>
        <div><ConnectForm t={t} lang={lang} works={forms.connect.works} privacyHref={href(lang, "privacy")} /><noscript><p>{t.form.noscript}</p></noscript></div>
      </div>
    </Shell>
  );
}

export function CommunityPage({ site }: { site: Site }) {
  const { t, ministries } = site;
  if (!site.preview && site.community.length === 0) notFound();
  const group = (kind: "ministerio" | "grupo", title: string) => {
    const items = ministries.filter((m) => m.kind === kind);
    if (!items.length && !site.preview) return null;
    return (
      <section className="wrap page-intro ministries">
        <h2>{title}</h2>
        <ul>
          {items.map((m) => <li key={m.id}><h3>{m.title}</h3><p>{m.text}</p><Flag show={m.unconfirmed} /></li>)}
          {items.length ? null : <li><Flag show need={`${title}: nome, para quem é, quando se reúne e com quem falar`} /></li>}
        </ul>
      </section>
    );
  };
  return (
    <Shell site={site} here={{ key: "community" }}>
      <Community site={site} page />
      <People site={site} />
      {group("ministerio", t.community.ministries)}
      {group("grupo", t.community.groups)}
    </Shell>
  );
}

export function EventsPage({ site, slug }: { site: Site; slug?: string }) {
  const { t, lang, events } = site;
  if (slug) {
    const e = events.find((x) => x.slug === slug);
    if (!e) notFound();
    return (
      <Shell site={site} here={{ key: "events", item: slug }}>
        <article className="wrap page-intro">
          <h1>{e.title}</h1>
          <p className="lead"><time dateTime={e.startsAt}>{formatInstant(e.startsAt, lang)}</time>{e.place ? <><br />{e.place}</> : null}</p>
          {e.photo ? <img className="event-photo" src={e.photo.src} alt={e.photo.alt} width={e.photo.width} height={e.photo.height} /> : null}
          <p className="event-text">{e.text}</p><Flag show={e.unconfirmed} />
          <p className="actions"><a className="link" href={href(lang, "events")}>{t.events.back}</a></p>
        </article>
      </Shell>
    );
  }
  if (!events.length && !site.preview) notFound();
  return (
    <Shell site={site} here={{ key: "events" }}>
      <div className="wrap page-intro">
        <h1>{t.events.title}</h1>
        {events.length ? null : <><p className="lead">{t.events.none}</p><Flag show need="Sem eventos, esta página não aparece no site público. Eventos vencidos saem sozinhos." /></>}
        <ul className="events">
          {events.map((e) => (
            <li key={e.slug}><a href={href(lang, "events", e.slug)}>
              <time dateTime={e.startsAt}>{formatInstant(e.startsAt, lang)}</time><h2>{e.title}</h2>{e.kind === "aviso" ? <span>{t.events.notice}</span> : null}{e.place ? <span>{e.place}</span> : null}<Flag show={e.unconfirmed} />
            </a></li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

export function AboutPage({ site }: { site: Site }) {
  const { t, about } = site;
  if (!about.value) notFound();
  return (
    <Shell site={site} here={{ key: "about" }}>
      <div className="wrap page-intro about"><h1>{t.about.title}</h1><div>{about.value.map((p) => <p key={p}>{p}</p>)}<Flag show={about.unconfirmed} need="História, liderança, no que cremos. Só entra o que a igreja aprovar." /></div></div>
    </Shell>
  );
}

export function ContactPage({ site }: { site: Site }) {
  const { t, lang, contact, schedule } = site;
  const v = schedule.venue;
  return (
    <Shell site={site} here={{ key: "contact" }}>
      <div className="wrap page-intro contact">
        <h1>{t.contact.title}</h1>
        <p className="lead">{t.contact.lead}</p>
        {contact.value ? <p className="contact-phone"><a href={contact.value.href} aria-label={fill(t.call, contact.value)}>{contact.value.phone}</a><Flag show={contact.unconfirmed} /></p> : null}
        <div className="contact-grid">
          {v ? <div><h2>{t.sunday.directions}</h2><p>{v.street}<br />{v.unit ? <>{v.unit}<br /></> : null}{v.city}</p><a className="link" href={`${href(lang, "visit")}#como-chegar`}>{t.sunday.directions}</a></div> : null}
          {schedule.services.length ? <div><h2>{t.contact.hours}</h2><p>{schedule.services.map((s) => formatTime(s.start, lang)).join(" · ")}</p><a className="link" href={href(lang, "visit")}>{t.plan}</a></div> : null}
          <div><h2>{t.contact.social}</h2><a className="link" href={site.instagram}>Instagram</a><br /><a className="link" href={site.youtube}>YouTube</a><br /><a className="link" href={site.facebook}>Facebook</a></div>
        </div>
      </div>
    </Shell>
  );
}

export function PrivacyPage({ site }: { site: Site }) {
  const { t, forms, giving } = site;
  const draft = giving.unconfirmed || forms.connect.unconfirmed || forms.prayer.unconfirmed;
  if (!site.preview && !forms.connect.visible && !forms.prayer.visible && !giving.visible) notFound();
  return (
    <Shell site={site} here={{ key: "privacy" }}>
      <div className="wrap page-intro privacy-page"><h1>{t.privacy.title}</h1><Flag show={draft} need={t.privacy.draft} />
        {t.privacy.body.map(([h, p]) => <section key={h}><h2>{h}</h2><p>{fill(p, { n: site.retentionDays })}</p></section>)}
      </div>
    </Shell>
  );
}
