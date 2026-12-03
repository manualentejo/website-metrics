"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiAddLine } from "@remixicon/react";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import { inputClass } from "@/components/ui/fields";

/** Novo projeto: nome e/ou link do site. O link é opcional e pode ser adicionado depois. */
export default function AddSiteBar({
  folders,
  defaultFolderId,
  onDone,
  bare = false,
}: {
  folders: { id: string; name: string }[];
  defaultFolderId?: string;
  /** Chamado com o id do projeto criado. */
  onDone?: (id: string) => void;
  /** Sem a moldura de cartão (para usar dentro de um diálogo). */
  bare?: boolean;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [folderId, setFolderId] = useState(defaultFolderId ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const ready = Boolean(name.trim() || url.trim());

  async function add() {
    if (!ready || busy) return;
    setBusy(true);
    setMsg(url.trim() ? "Analisando o site no computador e no celular. Leva cerca de 1 minuto." : "Criando o projeto…");
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url, folderId: folderId || null }),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) return setMsg(data?.error ?? "Não foi possível adicionar.");
    setName("");
    setUrl("");
    setMsg(data?.analysis?.some((r: { ok: boolean }) => !r.ok) ? "Projeto criado, mas a análise falhou em parte. Confira o link." : "Projeto criado.");
    router.refresh();
    onDone?.(data.id);
  }

  const enter = (e: React.KeyboardEvent) => e.key === "Enter" && add();

  return (
    <div className={bare ? "" : "panel-edge rounded-2xl bg-bg-white-0 p-4"}>
      <div className="flex flex-wrap gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={enter} maxLength={80} placeholder="Nome do projeto" aria-label="Nome do projeto" className={`${inputClass} min-w-[180px] flex-1`} />
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={enter} placeholder="Link do site (opcional)" aria-label="Link do site (opcional)" className={`${inputClass} min-w-[200px] flex-1`} />
        <Select value={folderId} onChange={(e) => setFolderId(e.target.value)} aria-label="Workspace" wrapperClassName={bare ? "min-w-[180px] flex-1" : "w-48"}>
          <option value="">Sem workspace</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </Select>
        <Button onClick={add} disabled={busy || !ready}>
          <RiAddLine className="h-4 w-4" />
          {busy ? "Criando…" : "Criar projeto"}
        </Button>
      </div>
      {msg && <p role="status" className="mt-2 text-paragraph-xs text-text-sub-600">{msg}</p>}
    </div>
  );
}
