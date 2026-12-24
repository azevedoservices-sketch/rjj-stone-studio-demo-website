"use client";
 
import { Button } from "@payloadcms/ui";
import { useState } from "react";

const field = { display: "block", width: "100%", minHeight: 44, padding: "8px 12px", margin: "6px 0 14px", fontSize: 16, background: "var(--theme-input-bg)", color: "inherit", border: "1px solid var(--theme-elevation-400)" };
const send = (path: string, method: string, body?: object) => fetch(path, { method, credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });

export function TwoStep({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const start = async () => {
    const r = await send("/api/users/mfa-setup", "POST");
    const j = (await r.json()) as { enabled?: boolean; secret: string; qr: string };
    if (j.enabled) location.reload(); else setSetup(j);
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await send("/api/users/mfa-verify", "POST", { code });
    if (r.ok) return location.reload();
    setNote(r.status === 429 ? "Muitas tentativas. Espere 15 minutos." : "Código errado ou já usado. Espere o próximo código e tente de novo.");
  };
  return (
    <>
      <h2>Verificação em duas etapas</h2>
      <p>Sua função dá acesso a informações protegidas. Confirme com o aplicativo autenticador do seu celular.</p>
      {!enabled && !setup ? <Button onClick={start}>Cadastrar meu celular</Button> : null}
      {setup ? <><p>1. Abra o aplicativo autenticador e leia este código:</p><img src={setup.qr} alt="Código QR para o aplicativo autenticador" width={240} height={240} /><p>Ou digite: <code>{setup.secret}</code></p></> : null}
      {enabled || setup ? (
        <form onSubmit={verify}>
          <label>Código de seis números<input style={field} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} /></label>
          <Button type="submit">Confirmar</Button>
        </form>
      ) : null}
      <p role="alert">{note}</p>
    </>
  );
}

type Kind = "confirmar" | "cancelar" | "horario" | "local";
/** Changes one date and nothing else. */
export function ChangeDate({ culto, change, date, label, holiday, undoOnly }: { culto: number; change: number | null; date: string; label: string; holiday: boolean; undoOnly?: boolean }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const [v, setV] = useState({ hora: "", rua: "", unidade: "", cidade: "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (path: string, method: string, body?: object) => {
    setBusy(true); setNote("");
    try {
      const r = await send(path, method, body);
      if (r.ok) return location.reload();
      const j = (await r.json().catch(() => null)) as { errors?: { message: string; data?: { errors?: { message: string }[] } }[] } | null;
      setNote(j?.errors?.[0]?.data?.errors?.[0]?.message ?? j?.errors?.[0]?.message ?? "Não foi salvo. Tente de novo.");
    } catch { setNote("Sem conexão. Nada foi salvo."); }
    setBusy(false);
  };
  const save = (tipo: Kind) => run(change ? `/api/mudancas/${change}` : "/api/mudancas", change ? "PATCH" : "POST", { culto, data: date, tipo, hora: tipo === "horario" ? v.hora : null, rua: tipo === "local" ? v.rua : null, unidade: tipo === "local" ? v.unidade : null, cidade: tipo === "local" ? v.cidade : null });
  const undo = change ? <Button buttonStyle="secondary" disabled={busy} onClick={() => run(`/api/mudancas/${change}`, "DELETE")}>Desfazer a mudança</Button> : null;
  if (undoOnly) return <div><p><strong>{label}</strong></p>{undo}<p role="alert">{note}</p></div>;
  const input = (k: keyof typeof v, l: string, type = "text") => <label>{l}<input style={field} type={type} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  return (
    <div>
      <h3 style={{ margin: "0 0 12px" }}>Alterar somente esta data</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {holiday ? <Button disabled={busy} onClick={() => save("confirmar")}>Confirmar este culto</Button> : null}
        <Button buttonStyle="secondary" onClick={() => setKind("horario")}>Mudar o horário</Button>
        <Button buttonStyle="secondary" onClick={() => setKind("local")}>Mudar o local</Button>
        <Button buttonStyle="secondary" onClick={() => setKind("cancelar")}>Cancelar este culto</Button>
        {undo}
      </div>
      {kind ? (
        <form onSubmit={(e) => { e.preventDefault(); void save(kind); }}>
          <p><strong>{kind === "cancelar" ? "Cancelar" : kind === "horario" ? "Novo horário" : "Novo local"}: {label}.</strong> Os outros cultos continuam iguais.</p>
          {kind === "horario" ? input("hora", "Horário", "time") : null}
          {kind === "local" ? <>{input("rua", "Rua e número (deixe em branco se ainda não souber)")}{input("unidade", "Sala ou suite")}{input("cidade", "Cidade e estado")}</> : null}
          <Button type="submit" disabled={busy}>{kind === "cancelar" ? "Sim, cancelar este culto" : "Salvar para esta data"}</Button>
        </form>
      ) : null}
      <p role="alert">{note}</p>
    </div>
  );
}
