import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { ARRIVAL } from "@/lib/links";
import { getSite } from "@/lib/site";
import "../globals.css";

const archivo = localFont({
  src: "../../fonts/archivo.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-archivo",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "font-stretch", value: "100% 115%" }],
});

const siteUrl = process.env.SITE_URL;

export const generateMetadata = async (): Promise<Metadata> => ({
  metadataBase: new URL((await getSite()).origin),
  title: { default: "Renaissance Church. Um Lugar de Recomeços", template: "%s | Renaissance Church" },
  description: "Uma igreja brasileira em Marlborough, Massachusetts.",
  robots: siteUrl ? undefined : { index: false, follow: false },
  openGraph: { type: "website", locale: "pt_BR", siteName: "Renaissance Church", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Um Lugar de Recomeços. Renaissance Church, Marlborough, MA" }] },
});

export const viewport: Viewport = { themeColor: "#0b0b0b" };

/* Runs before first paint. The opening plays once per session; visitors saving
   data get the still composition. */
const beforePaint = `(()=>{const d=document.documentElement.dataset;try{
if(navigator.connection&&navigator.connection.saveData)d.still="";
if(sessionStorage.getItem("aberto"))d.returning="";
const seen=()=>sessionStorage.setItem("aberto","1");
document.prerendering?document.addEventListener("prerenderingchange",seen,{once:true}):seen()}catch{}})()`;

const speculation = {
  prefetch: [{ urls: [ARRIVAL], eagerness: "moderate" }],
  prerender: [
    {
      where: { and: [{ href_matches: "/pt*" }, { not: { href_matches: "/pt/primeira-visita/calendario/*" } }] },
      eagerness: "moderate",
    },
  ],
};

export default async function PortugueseLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="pt-BR" className={archivo.variable} suppressHydrationWarning>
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
