import type { Lang } from "@/lib/routes";
import { LiveWall } from "./LiveWall";

/** The stage wall of the church, violet or turquoise. The violet one comes alive (LiveWall); until then, and without WebGL, the picture drifts slowly under the lights. */
export const Wall = ({ tone = "violeta" }: { tone?: "violeta" | "agua" }) => <div className={`wall wall-${tone}`} aria-hidden="true"><i />{tone === "violeta" ? <LiveWall /> : null}</div>;

/** A poster word, drawn ahead of time by scripts/art.mjs. One drawing for phones, one for wide screens. */
export function Word({ name, className = "" }: { name: string; className?: string }) {
  return (
    <picture>
      <source media="(min-width: 600px)" srcSet={`/letras/${name}-l.svg`} />
      <img className={`word ${className}`} src={`/letras/${name}-a.svg`} alt="" fetchPriority="low" decoding="async" />
    </picture>
  );
}

const VERBS = "Amar\u2003Conectar\u2003Discipular\u2003Servir\u2003Adorar\u2003".repeat(8);
/** The church's own edge band. */
export const Tick = ({ back }: { back?: boolean }) => <div className={`tick${back ? " tick-back" : ""}`} aria-hidden="true"><span>{VERBS}</span></div>;

export const SUNDAY: Record<Lang, string> = { pt: "domingo", en: "sunday", es: "domingo" };
export const MESSAGES: Record<Lang, string> = { pt: "mensagens", en: "messages", es: "mensajes" };
