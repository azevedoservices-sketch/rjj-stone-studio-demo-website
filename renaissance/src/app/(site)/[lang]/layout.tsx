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

const serif = localFont({
  src: [
    { path: "../../../fonts/instrument-serif-latin-400-normal.woff2", style: "normal" },
    { path: "../../../fonts/instrument-serif-latin-400-italic.woff2", style: "italic" },
  ],
  weight: "400", display: "swap", variable: "--font-serif", adjustFontFallback: "Times New Roman", preload: false,
});

const siteUrl = process.env.SITE_URL;

export const generateMetadata = async (): Promise<Metadata> => ({
  metadataBase: new URL((await getSite()).origin),
  title: { default: "Renaissance Church. Um Lugar de Recomeços", template: "%s | Renaissance Church" },
  robots: siteUrl ? undefined : { index: false, follow: false },
});

export const viewport: Viewport = { themeColor: "#0b0b0b" };

/* Runs before first paint. Motion plays only where it is welcome: never with
   reduced motion or data saving, which get the still composition. Someone who
   comes back to the home page by a link in the same visit gets it too: they saw
   the light open once and want the information. Reloading plays it again. */
const beforePaint = `(()=>{try{
if(navigator.connection&&navigator.connection.saveData)return;
const home=/^\\/(pt|en|es)\\/?$/.test(location.pathname),kind=performance.getEntriesByType("navigation")[0]?.type;
if(home)addEventListener("pagehide",()=>{try{sessionStorage.setItem("viu-abertura","1")}catch{}});
if(home&&kind==="navigate"&&sessionStorage.getItem("viu-abertura"))return;
if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.motion="";
}catch{}})()`;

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
    <html lang={isLang(lang) ? LOCALE[lang] : "pt-BR"} className={`${archivo.variable} ${serif.variable}`} suppressHydrationWarning>
      <body>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: beforePaint }} />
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
