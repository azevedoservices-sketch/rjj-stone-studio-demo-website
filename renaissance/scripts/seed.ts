// npm run seed. Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first account too.
import { getPayload } from "payload";
import config from "@payload-config";
import { seed } from "@/cms/seed";

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
if (password && password.length < 12) throw new Error("ADMIN_PASSWORD needs at least 12 characters");
console.log(await seed(await getPayload({ config }), email && password ? { email, password } : undefined));
process.exit(0);
