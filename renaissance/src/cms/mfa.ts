import QRCode from "qrcode";
import type { Endpoint, PayloadRequest } from "payload";
import { checkTotp, newTotpSecret, open, seal } from "./crypto";
import { tooMany } from "./limits";

const load = async (req: PayloadRequest) => (req.user ? req.payload.findByID({ collection: "users", id: req.user.id, showHiddenFields: true, depth: 0, overrideAccess: true }) : null);
const sameSite = (req: PayloadRequest) => { const o = req.headers.get("origin"); return Boolean(o) && new URL(o!).host === req.headers.get("host"); };

export const mfaEndpoints: Endpoint[] = [
  {
    path: "/mfa-setup", method: "post",
    handler: async (req) => {
      const user = await load(req);
      if (!user || !sameSite(req)) return Response.json({ error: "no" }, { status: 403 });
      // Once a phone is linked, only another owner's reset can replace it.
      if (user.mfaEnabled) return Response.json({ enabled: true });
      const secret = newTotpSecret();
      await req.payload.update({ collection: "users", id: user.id, data: { mfaSecret: seal(secret) }, overrideAccess: true, context: { quiet: true } });
      const link = `otpauth://totp/${encodeURIComponent(`Renaissance Church:${user.email}`)}?secret=${secret}&issuer=${encodeURIComponent("Renaissance Church")}`;
      return Response.json({ enabled: false, secret, qr: await QRCode.toDataURL(link, { margin: 1, width: 240 }) });
    },
  },
  {
    path: "/mfa-verify", method: "post",
    handler: async (req) => {
      const user = await load(req);
      const sid = (req.user as unknown as { _sid?: string })?._sid;
      if (!user?.mfaSecret || !sid || !sameSite(req)) return Response.json({ ok: false }, { status: 403 });
      if (await tooMany(req.payload, "mfa", String(user.id), 8, 15)) return Response.json({ ok: false, wait: true }, { status: 429 });
      const { code } = (await req.json?.().catch(() => ({}))) as { code?: unknown };
      const counter = checkTotp(open(user.mfaSecret), typeof code === "string" ? code.replace(/\D/g, "") : "", user.mfaLast ?? 0);
      if (counter === null) return Response.json({ ok: false }, { status: 400 });
      const live = new Set((user.sessions ?? []).map((s) => s.id));
      const kept = (user.mfaSessions ?? []).filter((s) => live.has(s.sid ?? "") && s.sid !== sid);
      await req.payload.update({ collection: "users", id: user.id, data: { mfaEnabled: true, mfaLast: counter, mfaSessions: [...kept.map(({ sid: s }) => ({ sid: s })), { sid }] }, overrideAccess: true, context: { quiet: true } });
      return Response.json({ ok: true });
    },
  },
];
