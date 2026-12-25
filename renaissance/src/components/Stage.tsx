import type { Lang } from "@/lib/routes";

/** A poster word, drawn ahead of time by scripts/art.mjs. One drawing for phones, one for wide screens. */
export function Word({ name, className = "" }: { name: string; className?: string }) {
  return (
    <picture>
      <source media="(min-width: 600px)" srcSet={`/letras/${name}-l.svg`} />
      <img className={`word ${className}`} src={`/letras/${name}-a.svg`} alt="" fetchPriority="low" decoding="async" />
    </picture>
  );
}

export const SUNDAY: Record<Lang, string> = { pt: "domingo", en: "sunday", es: "domingo" };
export const MESSAGES: Record<Lang, string> = { pt: "mensagens", en: "messages", es: "mensajes" };
