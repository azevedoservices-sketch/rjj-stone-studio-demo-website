import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";
/** Until the official address is set, search engines are asked to stay out. */
export default function robots(): MetadataRoute.Robots {
  const site = process.env.SITE_URL;
  return site
    ? { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/preview", "/reservado/", "/enviar/", "/pagar/", "/tarefas"] }, sitemap: `${site}/sitemap.xml` }
    : { rules: { userAgent: "*", disallow: "/" } };
}
