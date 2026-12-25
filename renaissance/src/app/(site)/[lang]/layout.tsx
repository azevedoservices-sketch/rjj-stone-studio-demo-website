import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { isLang, LOCALE } from "@/lib/routes";
import { getSite } from "@/lib/site";
import "../../globals.css";

const archivo = localFont({
  src: "../../../fonts/archivo.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-archivo",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "font-stretch", value: "75% 112%" }],
});

const script = localFont({
  src: "../../../fonts/instrument-serif-latin-400-italic.woff2",
  style: "italic", weight: "400", display: "swap", variable: "--font-script", adjustFontFallback: "Times New Roman",
});

const siteUrl = process.env.SITE_URL;

export const generateMetadata = async (): Promise<Metadata> => ({
  metadataBase: new URL((await getSite()).origin),
  title: { default: "Renaissance Church. Um Lugar de Recomeços", template: "%s | Renaissance Church" },
  robots: siteUrl ? undefined : { index: false, follow: false },
});

export const viewport: Viewport = { themeColor: "#0a0814" };

const speculation = {
  prerender: [
    {
      where: { or: ["pt", "en", "es"].map((l) => ({ href_matches: `/${l}*` })) },
      eagerness: "moderate",
    },
  ],
};

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={isLang(lang) ? LOCALE[lang] : "pt-BR"} className={`${archivo.variable} ${script.variable}`} suppressHydrationWarning>
      <body>
        {children}
        <script
          type="speculationrules"
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON.stringify(speculation) }}
        />
      </body>
    </html>
  );
}
