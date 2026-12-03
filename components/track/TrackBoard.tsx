"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiAddLine, RiCalendarLine, RiChat3Line, RiCheckboxCircleFill, RiCheckboxCircleLine, RiCheckLine, RiCloseLine, RiDeleteBinLine, RiListCheck2, RiUser3Line } from "@remixicon/react";
import Button from "@/components/ui/Button";
import Modal, { Field } from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { inputClass } from "@/components/ui/fields";
import { formatDateTime, formatDay } from "@/lib/format";
import { STAGES, progressOf, type StageKey, type TrackCard } from "@/lib/trackingTypes";

type Act = (body: Record<string, unknown>) => Promise<boolean>;

/** Quadro de acompanhamento (estilo Trello): uma coluna por etapa, cartões com subtarefas e comentários. */
export default function TrackBoard({ siteId, initial, canEdit, me, isOwner }: { siteId: string; initial: TrackCard[]; canEdit: boolean; me: string; isOwner: boolean }) {
  const [cards, setCards] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const router = useRouter();

  const act: Act = async (body) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sites/${siteId}/track`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Não foi possível salvar.");
      setCards(data.cards);
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Muda na tela antes de o servidor responder, para marcar e arrastar sem esperar.
  const optimistic = (cardId: string, patch: Partial<TrackCard>) => setCards((c) => c.map((x) => (x.id === cardId ? { ...x, ...patch } : x)));

  const progress = progressOf(cards);

  if (!cards.length) {
    return (
      <div className="rounded-2xl panel-edge bg-bg-white-0 px-6 py-12 text-center">
        <h2 className="text-label-lg text-text-strong-950">Acompanhamento ainda não iniciado</h2>
        <p className="mx-auto mt-1 max-w-md text-paragraph-sm text-text-sub-600">Cria as etapas Preview 1, Preview 2 e Final com uma lista inicial que você pode editar.</p>
        {canEdit && (
          <Button className="mt-4" disabled={busy} onClick={() => act({ action: "start" })}>
            {busy ? "Criando…" : "Iniciar acompanhamento"}
          </Button>
        )}
        {error && <p role="alert" className="mt-3 text-paragraph-xs text-error-base">{error}</p>}
      </div>
    );
  }

  const open = cards.find((c) => c.id === openId) ?? null;

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-paragraph-sm text-error-base">{error}</p>}
      <div className="grid gap-3 lg:grid-cols-3">
        {progress.stages.map((s) => {
          const list = cards.filter((c) => c.stage === s.key);
          const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
          return (
            <section
              key={s.key}
              aria-label={s.label}
              onDragOver={(e) => canEdit && drag && e.preventDefault()}
              onDrop={() => {
                if (!canEdit || !drag) return;
                const c = cards.find((x) => x.id === drag);
                setDrag(null);
                if (!c || c.stage === s.key) return;
                optimistic(c.id, { stage: s.key });
                void act({ action: "updateCard", cardId: c.id, stage: s.key });
              }}
              className="flex min-w-0 flex-col rounded-2xl bg-bg-weak-50 p-2.5 ring-1 ring-inset ring-stroke-soft-200"
            >
              <header className="px-1.5 pb-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-label-md text-text-strong-950">{s.label}</h2>
                  <span className="text-label-xs tabular-nums text-text-sub-600">{s.done}/{s.total}</span>
                </div>
                <p className="text-paragraph-xs text-text-sub-600">{s.hint}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg-soft-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className={`h-full rounded-full transition-all ${pct === 100 ? "bg-success-base" : "bg-bg-strong-950"}`} style={{ width: `${pct}%` }} />
                </div>
              </header>
              <ul className="space-y-2">
                {list.map((c) => {
                  const doneItems = c.items.filter((i) => i.done).length;
                  return (
                    <li key={c.id} draggable={canEdit} onDragStart={() => setDrag(c.id)} onDragEnd={() => setDrag(null)} className={`panel-edge rounded-xl bg-bg-white-0 p-3 ${canEdit ? "cursor-grab" : ""} ${drag === c.id ? "opacity-50" : ""}`}>
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          disabled={!canEdit}
                          aria-label={c.done ? "Reabrir cartão" : "Concluir cartão"}
                          aria-pressed={c.done}
                          onClick={() => {
                            optimistic(c.id, { done: !c.done });
                            void act({ action: "updateCard", cardId: c.id, done: !c.done });
                          }}
                          className="mt-px flex-shrink-0 disabled:cursor-default"
                        >
                          {c.done ? <RiCheckboxCircleFill className="size-5 text-success-base" /> : <RiCheckboxCircleLine className="size-5 text-text-soft-400" />}
                        </button>
                        <button type="button" onClick={() => setOpenId(c.id)} className="min-w-0 flex-1 text-left">
                          <span className={`block text-label-sm text-text-strong-950 ${c.done ? "line-through opacity-60" : ""}`}>{c.title}</span>
                          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-paragraph-xs text-text-sub-600">
                            {c.items.length > 0 && <span className="inline-flex items-center gap-1"><RiListCheck2 className="size-3.5" />{doneItems}/{c.items.length}</span>}
                            {c.comments.length > 0 && <span className="inline-flex items-center gap-1"><RiChat3Line className="size-3.5" />{c.comments.length}</span>}
                            {c.due && <span className="inline-flex items-center gap-1"><RiCalendarLine className="size-3.5" />{formatDay(`${c.due}T12:00:00Z`)}</span>}
                            {c.assignee && <span className="inline-flex items-center gap-1"><RiUser3Line className="size-3.5" />{c.assignee}</span>}
                          </span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {canEdit && <AddLine placeholder="Novo cartão" onAdd={(title) => act({ action: "addCard", stage: s.key, title })} />}
            </section>
          );
        })}
      </div>
      {open && <CardDialog key={open.id} card={open} canEdit={canEdit} me={me} isOwner={isOwner} act={act} optimistic={optimistic} error={error} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function AddLine({ placeholder, onAdd }: { placeholder: string; onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function add() {
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await onAdd(text.trim())) setText("");
    setBusy(false);
  }
  return (
    <div className="mt-2 flex gap-1.5">
      <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={placeholder} aria-label={placeholder} className={`${inputClass} min-w-0 flex-1`} />
      <Button variant="outline" size="icon" aria-label={`Adicionar: ${placeholder}`} disabled={busy || !text.trim()} onClick={add}>
        <RiAddLine className="size-4" />
      </Button>
    </div>
  );
}

function CardDialog({ card, canEdit, me, isOwner, act, optimistic, error, onClose }: { card: TrackCard; canEdit: boolean; me: string; isOwner: boolean; act: Act; optimistic: (id: string, p: Partial<TrackCard>) => void; error: string | null; onClose: () => void }) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);
  const [assignee, setAssignee] = useState(card.assignee ?? "");
  const [confirming, setConfirming] = useState(false);
  const save = (patch: Record<string, unknown>) => act({ action: "updateCard", cardId: card.id, ...patch });

  return (
    <Modal
      open
      onClose={onClose}
      title={card.title}
      footer={
        <>
          {canEdit &&
            (confirming ? (
              <Button variant="destructive" onClick={async () => (await act({ action: "deleteCard", cardId: card.id })) && onClose()}>Confirmar exclusão</Button>
            ) : (
              <Button variant="outline" onClick={() => setConfirming(true)}>
                <RiDeleteBinLine className="size-4" />
                Excluir
              </Button>
            ))}
          <Button onClick={onClose}>
            <RiCheckLine className="size-4" />
            Pronto
          </Button>
        </>
      }
    >
      <div className="max-h-[60vh] space-y-4 overflow-y-auto p-0.5">
        <Field label="Título">
          <input value={title} disabled={!canEdit} maxLength={120} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== card.title && save({ title })} className={`${inputClass} w-full`} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Etapa">
            <Select value={card.stage} disabled={!canEdit} wrapperClassName="w-full" onChange={(e) => { const stage = e.target.value as StageKey; optimistic(card.id, { stage }); void save({ stage }); }}>
              {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Responsável">
            <input value={assignee} disabled={!canEdit} maxLength={40} onChange={(e) => setAssignee(e.target.value)} onBlur={() => assignee !== (card.assignee ?? "") && save({ assignee })} className={`${inputClass} w-full`} />
          </Field>
          <Field label="Prazo">
            <input type="date" value={card.due ?? ""} disabled={!canEdit} onChange={(e) => { optimistic(card.id, { due: e.target.value || null }); void save({ due: e.target.value || null }); }} className={`${inputClass} w-full`} />
          </Field>
        </div>
        <Field label="Descrição">
          <textarea value={description} disabled={!canEdit} rows={3} maxLength={4000} onChange={(e) => setDescription(e.target.value)} onBlur={() => description !== card.description && save({ description })} className={`${inputClass} h-auto w-full resize-y py-2`} />
        </Field>

        <section>
          <h3 className="mb-1.5 text-label-sm text-text-strong-950">Subtarefas</h3>
          <ul className="space-y-0.5">
            {card.items.map((i) => (
              <li key={i.id} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-bg-weak-50">
                <input
                  type="checkbox"
                  checked={i.done}
                  disabled={!canEdit}
                  aria-label={i.text}
                  onChange={(e) => {
                    optimistic(card.id, { items: card.items.map((x) => (x.id === i.id ? { ...x, done: e.target.checked } : x)) });
                    void act({ action: "toggleItem", itemId: i.id, done: e.target.checked });
                  }}
                  className="size-4 flex-shrink-0 accent-[var(--bg-strong-950)]"
                />
                <span className={`min-w-0 flex-1 text-paragraph-sm text-text-strong-950 ${i.done ? "line-through opacity-60" : ""}`}>{i.text}</span>
                {canEdit && (
                  <button type="button" aria-label={`Remover ${i.text}`} onClick={() => act({ action: "deleteItem", itemId: i.id })} className="text-text-soft-400 hover:text-error-base">
                    <RiCloseLine className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {canEdit && <AddLine placeholder="Nova subtarefa" onAdd={(text) => act({ action: "addItem", cardId: card.id, text })} />}
        </section>

        <section>
          <h3 className="mb-1.5 text-label-sm text-text-strong-950">Comentários</h3>
          {card.comments.length === 0 && !canEdit && <p className="text-paragraph-sm text-text-sub-600">Sem comentários.</p>}
          <ul className="space-y-2">
            {card.comments.map((m) => (
              <li key={m.id} className="rounded-xl bg-bg-weak-50 px-3 py-2">
                <p className="flex items-center justify-between gap-2 text-paragraph-xs text-text-sub-600">
                  <span><strong className="font-medium text-text-strong-950">{m.authorName}</strong> · {formatDateTime(m.at)}</span>
                  {canEdit && (isOwner || m.authorEmail === me) && (
                    <button type="button" aria-label="Excluir comentário" onClick={() => act({ action: "deleteComment", commentId: m.id })} className="hover:text-error-base">
                      <RiCloseLine className="size-4" />
                    </button>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-paragraph-sm text-text-strong-950">{m.text}</p>
              </li>
            ))}
          </ul>
          {canEdit && <AddLine placeholder="Escrever comentário" onAdd={(text) => act({ action: "addComment", cardId: card.id, text })} />}
        </section>
        {error && <p role="alert" className="text-paragraph-xs text-error-base">{error}</p>}
      </div>
    </Modal>
  );
}
