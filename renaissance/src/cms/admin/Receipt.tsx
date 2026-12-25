import type { UIFieldServerProps } from "payload";
import { allowed } from "../access";

/** Opens the same PDF the donor receives. */
export async function OpenReceipt({ data, payload, req }: UIFieldServerProps) {
  const id = (data as { id?: number } | undefined)?.id;
  if (!id || !(await allowed(req, "tesouraria"))) return null;
  const doc = await payload.findByID({ collection: "contribuicoes", id, depth: 0, overrideAccess: true, showHiddenFields: true });
  return <p style={{ marginBottom: 24 }}><a href={`/recibo/${doc.recibo}`} target="_blank" rel="noreferrer">Abrir o recibo em PDF</a></p>;
}
