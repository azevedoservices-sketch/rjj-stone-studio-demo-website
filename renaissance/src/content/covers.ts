/**
 * Square covers cut from the church's own YouTube art, by message address.
 * A message without one gets a cover set in type, so the list never has a hole.
 */
const COVERS = new Set(["movidos-por-fe", "comunhao", "evangelismo-minha-missao", "a-igreja-da-presenca", "a-igreja-da-presenca-2"]);
export const cover = (slug: string) => (COVERS.has(slug) ? `/capas/${slug}.webp` : null);
