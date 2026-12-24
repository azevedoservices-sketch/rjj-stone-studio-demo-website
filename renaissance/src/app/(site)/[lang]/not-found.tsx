import { Shell } from "@/components/Shell";
import { href } from "@/lib/routes";
import { getSite } from "@/lib/site";

export default async function NotFound() {
  const { site } = await getSite();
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
