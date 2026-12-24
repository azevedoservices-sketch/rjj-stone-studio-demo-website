import type { Site, ShownMessage } from "@/lib/facts";
import { watchUrl } from "@/lib/links";

const isoDuration = (d: string) => {
  const [s = 0, m = 0, h = 0] = d.split(":").map(Number).reverse();
  return `PT${h ? `${h}H` : ""}${m}M${s}S`;
};

const Json = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;

/** uploadDate is left out on purpose: the church has not confirmed the dates. */
export function MessageData({ site, message: m, origin }: { site: Site; message: ShownMessage; origin: string }) {
  if (site.preview) return null;
  return <Json data={{ "@context": "https://schema.org", "@type": "VideoObject", name: m.title, description: `${m.title}. ${m.speaker}. ${site.name}.`, thumbnailUrl: origin + m.photo.src, embedUrl: `https://www.youtube-nocookie.com/embed/${m.videoId}`, sameAs: watchUrl(m.videoId), ...(m.duration ? { duration: isoDuration(m.duration) } : {}), inLanguage: "pt-BR" }} />;
}

export function StructuredData({ site }: { site: Site }) {
  // Preview values may be wrong, so they never become machine readable.
  if (site.preview) return null;
  const { venue } = site.schedule;
  return <Json data={{
    "@context": "https://schema.org",
    "@type": "Church",
    name: site.name,
    slogan: "Um Lugar de Recomeços",
    address: {
      "@type": "PostalAddress",
      ...(venue ? { streetAddress: [venue.street, venue.unit].filter(Boolean).join(", ") } : {}),
      addressLocality: "Marlborough",
      addressRegion: "MA",
      addressCountry: "US",
    },
    ...(site.contact.value ? { telephone: site.contact.value.phone } : {}),
    sameAs: [site.instagram, site.facebook, site.youtube],
  }} />;
}
