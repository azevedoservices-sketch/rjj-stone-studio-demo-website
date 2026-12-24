import { Shell } from "@/components/Shell";
import { VISIT } from "@/lib/links";
import { getSite } from "@/lib/site";

export default async function NotFound() {
  const { site } = await getSite();
  return (
    <Shell site={site}>
      <div className="wrap page-intro">
        <h1>Esta página não existe.</h1>
        <p className="lead">O endereço pode ter mudado. Você pode recomeçar por aqui.</p>
        <p className="actions">
          <a className="button" href="/pt">Ir para o início</a>
          <a className="link" href={VISIT}>Planeje sua visita</a>
        </p>
      </div>
    </Shell>
  );
}
