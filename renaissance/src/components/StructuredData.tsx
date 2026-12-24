import type { Site } from "@/lib/facts";

export function StructuredData({ site }: { site: Site }) {
  // Preview values may be wrong, so they never become machine readable.
  if (site.preview) return null;
  const { venue } = site.schedule;
  const data = {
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
    sameAs: [site.instagram, site.facebook, site.youtube],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
