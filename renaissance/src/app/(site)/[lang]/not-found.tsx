import { headers } from "next/headers";
import { Shell } from "@/components/Shell";
import { asLang } from "@/lib/giving";
import { href } from "@/lib/routes";
import { getSite } from "@/lib/site";

export default async function NotFound() {
  const asked = asLang((await headers()).get("x-lang"));
  const first = (await getSite(asked)).site;
  const site = first.languages.includes(asked) ? first : (await getSite()).site;
  const { t, lang } = site;
  return (
    <Shell site={site} here={{ key: null }}>
      <div className="wrap page-intro">
        <h1>{t.notFound.title}</h1>
        <p className="lead">{t.notFound.lead}</p>
        <p className="actions">
          <a className="button" href={href(lang, "home")}>{t.notFound.home}</a>
          <a className="link" href={href(lang, "visit")}>{t.plan}</a>
        </p>
      </div>
    </Shell>
  );
}
