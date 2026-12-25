import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatVenue, formatWhen, fill } from "@/lib/format";
import { href, isLang, LOCALE, match } from "@/lib/routes";
import { getSite } from "@/lib/site";
import { startAmount } from "@/lib/giving";
import { giftAfterPaying, myGifts } from "@/lib/gifts";
import { GivePage, MinePage, ReceiptPage } from "@/views/Give";
import { Home } from "@/views/Home";
import { Live, MessagePage, Messages } from "@/views/Messages";
import { AboutPage, CommunityPage, ConnectPage, ContactPage, EventsPage, PrayerPage, PrivacyPage } from "@/views/Pages";
import { Arrival, resolveInvite, Visit } from "@/views/Visit";

type Props = { params: Promise<{ lang: string; path?: string[] }>; searchParams: Promise<{ convite?: string | string[]; sessao?: string | string[]; chave?: string | string[]; valor?: string | string[] }> };

async function load(props: Props) {
  const { lang, path } = await props.params;
  const route = isLang(lang) ? match(lang, path) : null;
  if (!isLang(lang) || !route) notFound();
  const data = await getSite(lang);
  // A language that nobody has reviewed stays in the private preview.
  if (!data.site.languages.includes(lang)) notFound();
  const { convite, sessao, chave, valor } = await props.searchParams;
  const text = (v: unknown) => (typeof v === "string" ? v : null);
  return { ...data, ...route, lang, invite: text(convite), session: text(sessao), access: text(chave), start: startAmount(valor) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, key, item, lang, invite, now } = await load(props);
  const { t } = site;
  let title: string | undefined = key === "home" ? undefined : t.nav[key];
  let description = key === "visit" ? t.visit.description : t.description;
  let image = "/og.png";
  if (key === "messages" && item) {
    const m = site.messages.find((x) => x.slug === item);
    if (m) { title = m.title; description = `${m.title}. ${m.speaker}. ${site.name}`; image = m.photo.src; }
  }
  if (key === "events" && item) {
    const e = site.events.find((x) => x.slug === item);
    if (e) { title = e.title; description = e.text.slice(0, 160); }
  }
  if (key === "visit" && invite) {
    const { invited } = resolveInvite(site, now, invite);
    if (invited?.cancelled) description = fill(t.visit.cancelled, { when: formatWhen(invited, lang) });
    else if (invited?.phase === "past") description = fill(t.visit.invitePast, { when: formatWhen(invited, lang) });
    else if (invited) description = `${fill(t.visit.inviteWhen, { when: formatWhen(invited, lang) })}. ${invited.venue ? formatVenue(invited.venue) : site.city}`;
  }
  return {
    title: title ?? { absolute: `${site.name}. ${t.title.join(" ")}` }, description,
    // Left out when not needed: an undefined value would erase the layout's own rule.
    ...(key === "arrival" || key === "receipt" || key === "mine" ? { robots: { index: false } } : {}),
    openGraph: { title: title ?? `${site.name}. ${t.title.join(" ")}`, description, images: [image], locale: LOCALE[lang].replace("-", "_"), type: "website", siteName: site.name },
    alternates: { canonical: href(lang, key, item), languages: Object.fromEntries(site.languages.map((l) => [LOCALE[l], href(l, key, item)])) },
  };
}

export default async function Page(props: Props) {
  const { site, now, origin, key, item, invite, session, access, start } = await load(props);
  switch (key) {
    case "home": return <Home site={site} now={now} />;
    case "visit": return <Visit site={site} now={now} origin={origin} invite={invite} />;
    case "arrival": return <Arrival site={site} now={now} />;
    case "messages": return item ? <MessagePage site={site} slug={item} origin={origin} /> : <Messages site={site} />;
    case "live": return <Live site={site} />;
    case "events": return <EventsPage site={site} slug={item} />;
    case "community": return <CommunityPage site={site} />;
    case "connect": return <ConnectPage site={site} />;
    case "prayer": return <PrayerPage site={site} />;
    case "give": return <GivePage site={site} now={now} start={start} />;
    case "receipt": return <ReceiptPage site={site} now={now} result={session ? await giftAfterPaying(session) : "none"} />;
    case "mine": return <MinePage site={site} asked={Boolean(access)} mine={access ? await myGifts(access) : null} />;
    case "about": return <AboutPage site={site} />;
    case "contact": return <ContactPage site={site} />;
    case "privacy": return <PrivacyPage site={site} />;
  }
}
