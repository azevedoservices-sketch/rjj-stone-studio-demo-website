// Fills the browser-test database: content, one person per role, and both forms open.
import { getPayload } from "payload";
import config from "@payload-config";
import { seed } from "@/cms/seed";
import { reset } from "../db/reset";

const payload = await getPayload({ config });
await reset(payload);
await seed(payload, { email: "owner@example.com", password: "uma-senha-longa-1" });
for (const r of ["editor", "pastoral", "tesouraria"] as const) await payload.create({ collection: "users", data: { email: `${r}@example.com`, password: "uma-senha-longa-1", roles: [r] }, overrideAccess: true });
await payload.updateGlobal({ slug: "formularios", data: { privacidadeAprovada: true, conexao: true, oracao: true }, overrideAccess: true });
await payload.updateGlobal({ slug: "ofertas", data: { aberta: true, nomeLegal: "Igreja de Teste Inc", ein: "12-3456789", textoConferido: true, applePay: true, zelle: { texto: "zelle@example.com", confirmado: true } }, overrideAccess: true });
process.exit(0);
