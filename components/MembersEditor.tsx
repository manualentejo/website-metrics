"use client";

import { useState } from "react";
import { RiCloseLine } from "@remixicon/react";
import Button from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";
import { notification } from "@/hooks/use-notification";

export type Role = "viewer" | "editor";
export interface Member {
  email: string;
  role: Role;
}

export const ROLE_HELP = "Leitor só vê. Editor também roda auditorias e edita os sites e as tarefas. Excluir e convidar continua só com você.";

function RoleSelect({ value, onChange, disabled, label }: { value: Role; onChange: (r: Role) => void; disabled?: boolean; label: string }) {
  return (
    <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as Role)} className={`${inputClass} h-9 w-28 flex-shrink-0 py-0`}>
      <option value="viewer">Leitor</option>
      <option value="editor">Editor</option>
    </select>
  );
}

/** Convite por e-mail com papel, e a lista de quem tem acesso (dá para trocar o papel ou remover). */
export default function MembersEditor({ endpoint, members, onChange }: { endpoint: string; members: Member[] | null; onChange: (m: Member[]) => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(method: "POST" | "DELETE", body: object, ok: string) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(endpoint, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Não foi possível salvar.");
      onChange(data.members);
      notification({ status: "success", variant: "filled", title: ok });
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function invite() {
    if (!email.trim()) return;
    if (await call("POST", { email, role }, "Acesso concedido")) setEmail("");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && invite()} type="email" placeholder="email@exemplo.com" aria-label="E-mail da pessoa" className={`${inputClass} min-w-[12rem] flex-1`} />
        <RoleSelect value={role} onChange={setRole} label="Papel do convite" />
        <Button onClick={invite} disabled={busy || !email.trim()}>Convidar</Button>
      </div>
      <p className="text-paragraph-xs text-text-sub-600">{ROLE_HELP} A pessoa entra com a conta Google desse e-mail.</p>
      {error && <p role="alert" className="text-paragraph-xs text-error-base">{error}</p>}
      {members === null ? (
        <p className="text-paragraph-sm text-text-sub-600">Carregando…</p>
      ) : members.length === 0 ? (
        <p className="text-paragraph-sm text-text-sub-600">Ninguém convidado ainda.</p>
      ) : (
        <ul className="divide-y divide-stroke-soft-200 rounded-xl ring-1 ring-inset ring-stroke-soft-200">
          {members.map((m) => (
            <li key={m.email} className="flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-paragraph-sm text-text-strong-950">{m.email}</span>
              <RoleSelect value={m.role} disabled={busy} label={`Papel de ${m.email}`} onChange={(r) => call("POST", { email: m.email, role: r }, "Papel atualizado")} />
              <button type="button" onClick={() => call("DELETE", { email: m.email }, "Acesso removido")} disabled={busy} aria-label={`Remover acesso de ${m.email}`} className="flex size-8 items-center justify-center rounded-lg text-text-sub-600 hover:bg-[color:var(--accent-soft)] hover:text-error-base disabled:opacity-50">
                <RiCloseLine className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
