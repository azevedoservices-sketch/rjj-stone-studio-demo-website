import type { Access, PayloadRequest, Where } from "payload";

export type Role = "owner" | "editor" | "pastoral" | "tesouraria" | "viewer";
type StaffUser = { id: number | string; roles?: Role[]; _sid?: string };
const staff = (req: PayloadRequest) => req.user as unknown as StaffUser | null;

/** Two-step login is tied to one session: signing in elsewhere asks again. */
export async function mfaDone(req: PayloadRequest) {
  const user = staff(req);
  if (!user?._sid) return false;
  req.context.mfa ??= (async () => {
    const doc = await req.payload.findByID({ collection: "users", id: user.id, showHiddenFields: true, depth: 0, overrideAccess: true }).catch(() => null);
    return Boolean(doc?.mfaEnabled && doc.mfaSessions?.some((s) => s.sid === user._sid));
  })();
  return req.context.mfa as Promise<boolean>;
}
export const needsMfa = (roles: Role[] = []) => roles.some((r) => r === "owner" || r === "pastoral" || r === "tesouraria");

/** The single rule for staff access. Being the owner is not enough to read prayers. */
export async function allowed(req: PayloadRequest, ...roles: Role[]) {
  const own = staff(req)?.roles ?? [];
  if (!own.some((r) => roles.includes(r))) return false;
  return needsMfa(own) ? mfaDone(req) : true;
}
export const only = (...roles: Role[]): Access => ({ req }) => allowed(req, ...roles);
export const anyone = only("owner", "editor", "pastoral", "tesouraria", "viewer");
export const editors = only("owner", "editor");
export const nobody = () => false;

/** The only thing the public can fetch directly: photos with every permission in place. */
const APPROVED: Where = { and: [{ permissao: { equals: "concedida" } }, { or: [{ menores: { equals: false } }, { autorizacaoResponsaveis: { equals: true } }] }] };
export const photos: Access = async ({ req }) => ((await anyone({ req })) ? true : APPROVED);
export const photoApproved = (m: { permissao?: string | null; menores?: boolean | null; autorizacaoResponsaveis?: boolean | null }) =>
  m.permissao === "concedida" && (!m.menores || Boolean(m.autorizacaoResponsaveis));
