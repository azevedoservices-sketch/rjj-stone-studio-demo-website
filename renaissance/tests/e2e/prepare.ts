// Fills the browser-test database: content, one person per role, and both forms open.
import { getPayload } from "payload";
import config from "@payload-config";
import { seed } from "@/cms/seed";
import { reset } from "../db/reset";

const payload = await getPayload({ config });
await reset(payload);
await seed(payload, { email: "owner@example.com", password: "uma-senha-longa-1" });
for (const r of ["editor", "pastoral"] as const) await payload.create({ collection: "users", data: { email: `${r}@example.com`, password: "uma-senha-longa-1", roles: [r] }, overrideAccess: true });
await payload.updateGlobal({ slug: "formularios", data: { privacidadeAprovada: true, conexao: true, oracao: true }, overrideAccess: true });
process.exit(0);
