"use client";

import { useState } from "react";
import Button, { buttonClass } from "@/components/ui/Button";
import Modal, { Field } from "@/components/ui/Modal";
import { inputClass } from "@/components/ui/fields";

export interface ClickUpState {
  oauth: boolean;
  connected: boolean;
  username: string | null;
  error?: string;
}

export default function ClickUpDialog({ state, onClose, onChange }: { state: ClickUpState; onClose: () => void; onChange: () => Promise<void> }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(method: "POST" | "DELETE") {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/clickup", { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? JSON.stringify({ token }) : undefined }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      return setError(data?.error ?? "Não foi possível salvar.");
    }
    await onChange();
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="ClickUp">
      <div className="space-y-4">
        {state.connected ? (
          <>
            <p className="text-paragraph-sm text-text-sub-600">
              Conectado{state.username ? ` como ${state.username}` : ""}. Aparecem aqui as tarefas abertas em que você é responsável. Só você as vê.
            </p>
            {state.error && <p role="alert" className="text-paragraph-xs text-error-base">{state.error}</p>}
            <div className="flex flex-wrap gap-2">
              {state.oauth && <a href="/api/clickup/connect" className={buttonClass("outline")}>Conectar novamente</a>}
              <Button variant="destructive" disabled={busy} onClick={() => send("DELETE")}>Desconectar</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-paragraph-sm text-text-sub-600">Veja aqui as tarefas do ClickUp em que você é responsável. O acesso é só de leitura e cada pessoa conecta a própria conta.</p>
            {state.oauth && <a href="/api/clickup/connect" className={buttonClass("primary", "md", "w-full")}>Entrar com o ClickUp</a>}
            <Field label={state.oauth ? "Ou use seu token pessoal" : "Seu token pessoal do ClickUp"} hint="No ClickUp: foto do perfil → Settings → Apps → API Token. O token fica cifrado.">
              <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} onKeyDown={(e) => e.key === "Enter" && token.trim() && send("POST")} placeholder="pk_…" className={`${inputClass} w-full`} />
            </Field>
            <Button className="w-full" variant={state.oauth ? "outline" : "primary"} disabled={busy || !token.trim()} onClick={() => send("POST")}>
              {busy ? "Conectando…" : "Conectar com o token"}
            </Button>
          </>
        )}
        {error && <p role="alert" className="text-paragraph-xs text-error-base">{error}</p>}
      </div>
    </Modal>
  );
}
