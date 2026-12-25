import { createLocalReq, type BasePayload, type TypedUser } from "payload";
import { allowed, mfaDone, needsMfa, type Role } from "../access";
import { giftsIn, totals } from "../ledger";
import { loadChurch } from "../load";
import { isTestMode, stripeReady } from "../stripe";
import { resolveChurch } from "@/lib/facts";
import { giftDay, money } from "@/lib/giving";
import { formatDate, formatTime, formatVenue } from "@/lib/format";
import { nextGathering } from "@/lib/schedule";
import { ChangeDate, TwoStep } from "./Client";

const box = { border: "1px solid var(--theme-elevation-150)", padding: 24, marginBottom: 24, maxWidth: 760 };

/** First thing a volunteer sees: the next service, exactly as visitors see it. */
export async function Dashboard({ payload, user: account }: { payload: BasePayload; user: TypedUser | null }) {
  if (!account) return null;
  const req = await createLocalReq({ user: account }, payload);
  const user = account as unknown as { roles?: Role[]; mfaEnabled?: boolean };
  if (needsMfa(user.roles) && !(await mfaDone(req))) return <div style={box}><TwoStep enabled={Boolean(user.mfaEnabled)} /></div>;

  const site = resolveChurch(await loadChurch(), "public");
  const { gathering: g, cancelled } = nextGathering(site.schedule, new Date());
  const canEdit = await allowed(req, "owner", "editor");
  const list = async (g: { id: string; date: string } | null) => {
    if (!g) return null;
    const culto = (await req.payload.find({ collection: "cultos", where: { slug: { equals: g.id.slice(0, -11) } }, limit: 1, depth: 0, overrideAccess: true })).docs[0];
    const change = culto ? (await req.payload.find({ collection: "mudancas", where: { and: [{ culto: { equals: culto.id } }, { data: { equals: g.date } }] }, limit: 1, depth: 0, overrideAccess: true })).docs[0] : null;
    return culto ? { culto: culto.id, change: change?.id ?? null } : null;
  };
  const ref = await list(g);
  const undo = await Promise.all(cancelled.map(async (c) => ({ label: `${formatDate(c.date)}, ${formatTime(c.time)}`, change: (await list(c))?.change ?? null })));
  return (
    <>
    {(await allowed(req, "tesouraria")) ? <Treasury payload={payload} /> : null}
    <div style={box}>
      <h2 style={{ margin: "0 0 12px" }}>Próximo culto</h2>
      {g ? (
        <>
          <p style={{ fontSize: 26, fontWeight: 700, margin: "0 0 8px", lineHeight: 1.2 }}>{formatDate(g.date)}, {formatTime(g.time)}</p>
          <p>{g.venue ? formatVenue(g.venue) : "Local não confirmado. O site pede para a pessoa confirmar o endereço."}</p>
          {g.holiday ? <p><strong>Semana de festas.</strong> O site avisa que é preciso confirmar antes de vir. Se este culto vai acontecer, confirme abaixo.</p> : null}
        </>
      ) : <p>Nenhum culto confirmado aparece no site.</p>}
      <p style={{ display: "flex", gap: 20, margin: "14px 0 24px" }}><a href="/pt/primeira-visita" target="_blank" rel="noreferrer">Ver como o visitante vê</a><a href="/preview" target="_blank" rel="noreferrer">Abrir a prévia privada</a></p>
      {canEdit && g && ref ? <ChangeDate culto={ref.culto} change={ref.change} date={g.date} label={`${formatDate(g.date)}, ${formatTime(g.time)}`} holiday={g.holiday} /> : null}
      {canEdit ? undo.map((u) => (u.change ? <ChangeDate key={u.label} undoOnly culto={0} change={u.change} date="" label={`Cancelado: ${u.label}`} holiday={false} /> : null)) : null}
    </div>
    </>
  );
}

/** Only for the treasurer. What was given back, disputed or cancelled is already out of these sums. */
async function Treasury({ payload }: { payload: BasePayload }) {
  const today = giftDay(new Date().toISOString()), year = Number(today.slice(0, 4));
  const gifts = await giftsIn(payload, year);
  const month = totals(gifts.filter((g) => giftDay(g.date).startsWith(today.slice(0, 7)))), all = totals(gifts);
  const count = async (envio: "fila" | "falhou") => (await payload.count({ collection: "contribuicoes", where: { envio: { equals: envio } }, overrideAccess: true })).totalDocs;
  const [queued, failed] = await Promise.all([count("fila"), count("falhou")]);
  const big = { fontSize: 26, fontWeight: 700, margin: "0 0 4px", lineHeight: 1.2 };
  return (
    <div style={box}>
      <h2 style={{ margin: "0 0 16px" }}>Ofertas</h2>
      {stripeReady() && isTestMode() ? <p><strong>O Stripe está em modo de teste. Nenhum pagamento é real.</strong></p> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 48px" }}>
        <div><p style={big}>{money(month.gifted)}</p><p>Dízimos e ofertas neste mês</p></div>
        <div><p style={big}>{money(all.gifted)}</p><p>Dízimos e ofertas em {year}</p></div>
        {all.paid ? <div><p style={big}>{money(all.paid)}</p><p>Pagamentos em {year} (não são doações)</p></div> : null}
      </div>
      {all.funds.length ? <table style={{ width: "100%", margin: "18px 0", borderCollapse: "collapse" }}><thead><tr><th style={{ textAlign: "left" }}>Destino em {year}</th><th style={{ textAlign: "right" }}>Total</th></tr></thead><tbody>{all.funds.map(([f, n]) => <tr key={f} style={{ borderTop: "1px solid var(--theme-elevation-150)" }}><td style={{ padding: "8px 0" }}>{f}</td><td style={{ textAlign: "right" }}>{money(n)}</td></tr>)}</tbody></table> : null}
      <p>Valores antes das taxas do Stripe.</p>
      {failed ? <p><strong>{failed} recibo(s) não chegaram por e-mail.</strong> Abra a contribuição e envie o PDF de outro jeito.</p> : null}
      {queued ? <p>{queued} recibo(s) na fila de e-mail.</p> : null}
      <p style={{ display: "flex", flexWrap: "wrap", gap: 20, margin: "14px 0 0" }}><a href="/admin/collections/contribuicoes/create">Registrar Zelle, cheque ou dinheiro</a><a href={`/api/contribuicoes/exportar?ano=${year}`}>Baixar planilha de {year}</a><a href={`/api/contribuicoes/exportar?ano=${year - 1}`}>Baixar planilha de {year - 1}</a></p>
    </div>
  );
}
