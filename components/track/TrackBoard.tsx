"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCalendarLine,
  RiChat3Line,
  RiCheckboxCircleLine,
  RiCheckLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiFlagLine,
  RiLayoutColumnLine,
  RiListCheck2,
  RiSearchLine,
} from "@remixicon/react";
import Button from "@/components/ui/Button";
import Modal, { Field } from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { Segmented } from "@/components/ui/Page";
import { inputClass } from "@/components/ui/fields";
import { formatDateTime, formatDay } from "@/lib/format";
import { PRIORITIES, STAGES, STAGE_PILL, STATUSES, progressOf, todayKey, type PriorityKey, type StageKey, type StatusKey, type TrackCard } from "@/lib/trackingTypes";

type Act = (body: Record<string, unknown>) => Promise<boolean>;
type View = "kanban" | "lista" | "calendario";
type Group = "stage" | "status";

const stageLabel = (k: StageKey) => STAGES.find((s) => s.key === k)!.label;
const statusOf = (k: StatusKey) => STATUSES.find((s) => s.key === k)!;
const priorityOf = (k: PriorityKey | null) => PRIORITIES.find((p) => p.key === k) ?? null;
const day = (d: string) => formatDay(`${d}T12:00:00Z`);
const late = (c: TrackCard) => !c.done && !!c.due && c.due < todayKey();

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-label-xs ${className}`}>{children}</span>;
}

function Priority({ value }: { value: PriorityKey | null }) {
  const p = priorityOf(value);
  return p ? (
    <Pill className={p.cls}>
      <RiFlagLine className="size-3" />
      {p.label}
    </Pill>
  ) : null;
}

function Avatar({ name }: { name: string }) {
  return (
    <span title={name} className="flex size-6 flex-shrink-0 items-center justify-center rounded-full bg-bg-strong-950 text-[10px] uppercase text-text-white-0">
      {name.slice(0, 2)}
    </span>
  );
}

export interface Health {
  performance: number | null;
  seo: number | null;
  geo: number | null;
}

/** Trilha Preview 1 → Preview 2 → Final: mostra o avanço e filtra o quadro por etapa. */
function StageTrail({ cards, selected, onSelect }: { cards: TrackCard[]; selected: "" | StageKey; onSelect: (s: "" | StageKey) => void }) {
  const progress = progressOf(cards);
  const overdue = cards.filter(late).length;
  const next = cards.filter((c) => !c.done && c.due && c.due >= todayKey()).sort((a, b) => a.due!.localeCompare(b.due!))[0];
  const done = cards.filter((c) => c.done).length;
  return (
    <section aria-label="Andamento do projeto" className="panel-edge flex min-w-0 flex-col gap-3 rounded-2xl bg-bg-white-0 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-label-md text-text-strong-950">
          {progress.finished ? "Projeto concluído" : `Etapa atual: ${progress.current?.label ?? "—"}`}
          <span className="ml-2 text-paragraph-sm tabular-nums text-text-sub-600">{Math.round((done / cards.length) * 100)}%</span>
        </h2>
        <span className="flex flex-wrap items-center gap-2">
          {overdue > 0 && <Pill className="bg-error-lighter text-error-base"><RiErrorWarningLine className="size-3" />{overdue} {overdue === 1 ? "atrasada" : "atrasadas"}</Pill>}
          {next && <Pill className="bg-bg-weak-50 text-text-sub-600"><RiCalendarLine className="size-3" />Próximo prazo: {day(next.due!)}</Pill>}
        </span>
      </div>
      <ol className="grid gap-2 sm:grid-cols-3">
        {progress.stages.map((s, i) => {
          const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
          const complete = s.total > 0 && s.done === s.total;
          const on = selected === s.key;
          return (
            <li key={s.key}>
              <button type="button" aria-pressed={on} title={on ? "Mostrar todas as etapas" : `Mostrar só ${s.label}`} onClick={() => onSelect(on ? "" : s.key)} className={`h-full w-full rounded-xl p-3 text-left ring-1 ring-inset transition hover:bg-[color:var(--accent-soft)] ${on ? "bg-[color:var(--accent-soft)] ring-stroke-strong-950" : "ring-stroke-soft-200"}`}>
                <span className="flex items-center gap-2">
                  <span className={`flex size-6 flex-shrink-0 items-center justify-center rounded-full text-label-xs ${complete ? "bg-success-base text-text-white-0" : progress.current?.key === s.key ? "bg-bg-strong-950 text-text-white-0" : "bg-bg-soft-200 text-text-sub-600"}`}>
                    {complete ? <RiCheckLine className="size-3.5" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-label-sm text-text-strong-950">{s.label}</span>
                  <span className="text-paragraph-xs tabular-nums text-text-sub-600">{s.done}/{s.total}</span>
                </span>
                <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-bg-soft-200">
                  <span className={`block h-full rounded-full ${complete ? "bg-success-base" : "bg-bg-strong-950"}`} style={{ width: `${pct}%` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Notas do site ligadas ao projeto, com atalho para cada ferramenta. */
function SiteHealth({ siteId, health }: { siteId: string; health: Health }) {
  const items = [
    { label: "Desempenho", value: health.performance, tab: "performance" },
    { label: "SEO", value: health.seo, tab: "performance" },
    { label: "GEO", value: health.geo, tab: "geo" },
  ];
  return (
    <section aria-label="Saúde do site" className="panel-edge flex flex-col gap-3 rounded-2xl bg-bg-white-0 p-4">
      <h2 className="text-label-md text-text-strong-950">Saúde do site</h2>
      <ul className="grid flex-1 grid-cols-3 gap-2">
        {items.map((i) => {
          const tone = i.value === null ? "text-text-soft-400" : i.value >= 90 ? "text-success-base" : i.value >= 50 ? "text-warning-base" : "text-error-base";
          return (
            <li key={i.label}>
              <Link href={`/site/${siteId}/${i.tab}`} className="flex h-full flex-col items-center justify-center rounded-xl px-2 py-3 ring-1 ring-inset ring-stroke-soft-200 transition hover:bg-[color:var(--accent-soft)]">
                <span className={`text-title-h5 tabular-nums ${tone}`}>{i.value ?? "—"}</span>
                <span className="text-paragraph-xs text-text-sub-600">{i.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QuickAdd({ label, onAdd }: { label: string; onAdd: (title: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stroke-sub-300 text-label-sm text-text-sub-600 hover:bg-[color:var(--accent-soft)] hover:text-text-strong-950">
        <RiAddLine className="size-4" />
        Adicionar tarefa
      </button>
    );
  }
  async function add() {
    if (!title.trim() || busy) return;
    setBusy(true);
    if (await onAdd(title.trim())) setTitle("");
    setBusy(false);
  }
  return (
    <input
      autoFocus
      value={title}
      maxLength={120}
      readOnly={busy}
      aria-label={`Nova tarefa em ${label}`}
      placeholder="Título e Enter"
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") void add();
        if (e.key === "Escape") setOpen(false);
      }}
      onBlur={() => !title.trim() && setOpen(false)}
      className={`${inputClass} w-full`}
    />
  );
}

/** Quadro do projeto: indicadores, visões (Kanban, Lista, Calendário) e tarefas por etapa ou status. */
export default function TrackBoard({ siteId, initial, canEdit, me, isOwner, health }: { siteId: string; initial: TrackCard[]; canEdit: boolean; me: string; isOwner: boolean; health: Health | null }) {
  const [cards, setCards] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState<Partial<{ stage: StageKey; status: StatusKey; due: string }> | null>(null);
  const [view, setView] = useState<View>("kanban");
  const [group, setGroup] = useState<Group>("stage");
  const [stage, setStage] = useState<"" | StageKey>("");
  const [priority, setPriority] = useState<"" | PriorityKey>("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
  const move = (cardId: string, patch: { stage?: StageKey; status?: StatusKey }) => {
    optimistic(cardId, { ...patch, ...(patch.status ? { done: patch.status === "done" } : {}) });
    void act({ action: "updateCard", cardId, ...patch });
  };

  if (!cards.length) {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="panel-edge rounded-2xl bg-bg-white-0 px-6 py-12 text-center">
        <h2 className="text-label-lg text-text-strong-950">Este projeto ainda não tem tarefas</h2>
        <p className="mx-auto mt-1 max-w-md text-paragraph-sm text-text-sub-600">Comece com o modelo das etapas Preview 1, Preview 2 e Final, que você pode editar.</p>
        {canEdit && (
          <Button className="mt-4" disabled={busy} onClick={() => act({ action: "start" })}>
            {busy ? "Criando…" : "Iniciar acompanhamento"}
          </Button>
        )}
        {error && <p role="alert" className="mt-3 text-paragraph-xs text-error-base">{error}</p>}
      </div>
      {health && <SiteHealth siteId={siteId} health={health} />}
      </div>
    );
  }

  const term = q.trim().toLowerCase();
  const list = cards.filter((c) => (!stage || c.stage === stage) && (!priority || c.priority === priority) && (!term || `${c.title} ${c.description} ${c.assignee ?? ""}`.toLowerCase().includes(term)));
  const open = cards.find((c) => c.id === openId) ?? null;

  return (
    <div className="space-y-4">
      <div className={`grid gap-4 ${health ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
        <StageTrail cards={cards} selected={stage} onSelect={setStage} />
        {health && <SiteHealth siteId={siteId} health={health} />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Visão"
          items={[
            { label: "Kanban", href: "#", active: view === "kanban" },
            { label: "Lista", href: "#", active: view === "lista" },
            { label: "Calendário", href: "#", active: view === "calendario" },
          ]}
          onSelect={(i) => setView((["kanban", "lista", "calendario"] as const)[i])}
        />
        {view === "kanban" && (
          <Segmented
            label="Colunas"
            items={[
              { label: "Por etapa", href: "#", active: group === "stage" },
              { label: "Por status", href: "#", active: group === "status" },
            ]}
            onSelect={(i) => setGroup(i === 0 ? "stage" : "status")}
          />
        )}
        <label className="relative min-w-[10rem] flex-1 sm:max-w-[15rem]">
          <span className="sr-only">Buscar tarefa</span>
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-soft-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tarefa" className={`${inputClass} w-full pl-9`} />
        </label>
        <Select value={priority} onChange={(e) => setPriority(e.target.value as "" | PriorityKey)} aria-label="Prioridade" wrapperClassName="w-36">
          <option value="">Prioridade</option>
          {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </Select>
        {canEdit && (
          <Button className="ml-auto" onClick={() => setCreating({})}>
            <RiAddLine className="size-4" />
            Nova tarefa
          </Button>
        )}
      </div>

      {error && <p role="alert" className="text-paragraph-sm text-error-base">{error}</p>}

      {view === "kanban" && <Kanban cards={list} group={group} canEdit={canEdit} onOpen={setOpenId} onQuickAdd={(patch, title) => act({ action: "addCard", title, stage: patch.stage ?? (stage || progressOf(cards).current?.key || "preview1"), status: patch.status ?? "todo" })} onNew={setCreating} onMove={move} />}
      {view === "lista" && <ListView cards={list} canEdit={canEdit} onOpen={setOpenId} onMove={move} />}
      {view === "calendario" && <CalendarView cards={list} canEdit={canEdit} onOpen={setOpenId} onNew={setCreating} />}

      {creating && <NewTaskDialog preset={creating} act={act} error={error} onClose={() => setCreating(null)} />}
      {open && <CardDialog key={open.id} card={open} canEdit={canEdit} me={me} isOwner={isOwner} act={act} optimistic={optimistic} error={error} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Kanban({ cards, group, canEdit, onOpen, onNew, onMove, onQuickAdd }: { onQuickAdd: (p: { stage?: StageKey; status?: StatusKey }, title: string) => Promise<boolean>; cards: TrackCard[]; group: Group; canEdit: boolean; onOpen: (id: string) => void; onNew: (p: { stage?: StageKey; status?: StatusKey }) => void; onMove: (id: string, p: { stage?: StageKey; status?: StatusKey }) => void }) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const columns =
    group === "stage"
      ? STAGES.map((s) => ({ key: s.key as string, label: s.label, pill: STAGE_PILL[s.key], patch: { stage: s.key } as { stage?: StageKey; status?: StatusKey } }))
      : STATUSES.map((s) => ({ key: s.key as string, label: s.label, pill: s.pill as string, patch: { status: s.key } as { stage?: StageKey; status?: StatusKey } }));
  const keyOf = (c: TrackCard) => (group === "stage" ? c.stage : c.status);

  return (
    <div className="overflow-x-auto pb-1">
      <div className={`grid gap-3 ${group === "stage" ? "md:min-w-[48rem] md:grid-cols-3" : "md:min-w-[64rem] md:grid-cols-4"}`}>
        {columns.map((col) => {
          const items = cards.filter((c) => keyOf(c) === col.key);
          return (
            <section
              key={col.key}
              aria-label={col.label}
              onDragOver={(e) => {
                if (!canEdit || !drag) return;
                e.preventDefault();
                setOver(col.key);
              }}
              onDrop={() => {
                const c = cards.find((x) => x.id === drag);
                setDrag(null);
                setOver(null);
                if (canEdit && c && keyOf(c) !== col.key) onMove(c.id, col.patch);
              }}
              className="flex min-w-0 flex-col gap-2"
            >
              <header className="flex items-center justify-between gap-2">
                <span className={`inline-flex h-8 items-center gap-2 rounded-full pl-3 pr-1.5 text-label-sm ${col.pill}`}>
                  {col.label}
                  <span className="rounded-full bg-bg-white-0 px-2 text-label-xs tabular-nums text-text-strong-950">{items.length}</span>
                </span>
                {canEdit && (
                  <button type="button" aria-label={`Nova tarefa em ${col.label}`} onClick={() => onNew(col.patch)} className="flex size-8 items-center justify-center rounded-lg text-text-sub-600 hover:bg-[color:var(--accent-soft)] hover:text-text-strong-950">
                    <RiAddLine className="size-4" />
                  </button>
                )}
              </header>
              <ul className={`min-h-[6rem] flex-1 space-y-2 rounded-2xl p-1 transition ${over === col.key && drag ? "bg-bg-soft-200 ring-1 ring-dashed ring-stroke-sub-300" : ""}`}>
                {items.map((c) => {
                  const doneItems = c.items.filter((i) => i.done).length;
                  return (
                    <li key={c.id} draggable={canEdit} onDragStart={() => setDrag(c.id)} onDragEnd={() => { setDrag(null); setOver(null); }} className={drag === c.id ? "opacity-50" : ""}>
                      <button type="button" onClick={() => onOpen(c.id)} className={`panel-edge block w-full rounded-2xl bg-bg-white-0 p-3.5 text-left transition hover:-translate-y-px ${canEdit ? "cursor-grab" : ""}`}>
                        <span className="flex flex-wrap items-center gap-1.5">
                          {group === "stage" ? <Pill className={statusOf(c.status).pill}>{statusOf(c.status).label}</Pill> : <Pill className={STAGE_PILL[c.stage]}>{stageLabel(c.stage)}</Pill>}
                          <Priority value={c.priority} />
                        </span>
                        <span className={`mt-2.5 block text-label-md text-text-strong-950 ${c.done ? "line-through opacity-60" : ""}`}>{c.title}</span>
                        {c.description && <span className="mt-0.5 block truncate text-paragraph-xs text-text-sub-600">{c.description}</span>}
                        {c.due && (
                          <span className={`mt-2.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-paragraph-xs ${late(c) ? "bg-error-lighter text-error-base" : "bg-bg-weak-50 text-text-sub-600"}`}>
                            <RiCalendarLine className="size-3.5" />
                            Prazo: {day(c.due)}
                          </span>
                        )}
                        <span className="mt-3 flex items-center justify-between gap-2 border-t border-stroke-soft-200 pt-2.5 text-paragraph-xs text-text-sub-600">
                          {c.assignee ? <Avatar name={c.assignee} /> : <span className="text-text-soft-400">Sem responsável</span>}
                          <span className="flex items-center gap-3">
                            {c.items.length > 0 && <span className="inline-flex items-center gap-1"><RiListCheck2 className="size-3.5" />{doneItems}/{c.items.length}</span>}
                            <span className="inline-flex items-center gap-1"><RiChat3Line className="size-3.5" />{c.comments.length}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {canEdit ? (
                  <li><QuickAdd label={col.label} onAdd={(title) => onQuickAdd(col.patch, title)} /></li>
                ) : (
                  items.length === 0 && <li className="px-3 py-5 text-center text-paragraph-xs text-text-soft-400">Sem tarefas</li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function ListView({ cards, canEdit, onOpen, onMove }: { cards: TrackCard[]; canEdit: boolean; onOpen: (id: string) => void; onMove: (id: string, p: { status: StatusKey }) => void }) {
  return (
    <div className="panel-edge overflow-x-auto rounded-2xl bg-bg-white-0">
      <table className="w-full min-w-[44rem] text-left">
        <thead>
          <tr className="border-b border-stroke-soft-200 text-label-xs uppercase tracking-wide text-text-soft-400">
            {["Tarefa", "Etapa", "Status", "Prioridade", "Responsável", "Prazo"].map((h) => <th key={h} className="px-4 py-2.5 font-normal">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {cards.map((c) => (
            <tr key={c.id} className="border-b border-stroke-soft-200 last:border-b-0 hover:bg-bg-weak-50">
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => onOpen(c.id)} className={`text-left text-label-sm text-text-strong-950 hover:underline ${c.done ? "line-through opacity-60" : ""}`}>{c.title}</button>
              </td>
              <td className="px-4 py-2.5"><Pill className={STAGE_PILL[c.stage]}>{stageLabel(c.stage)}</Pill></td>
              <td className="px-4 py-2.5">
                <Select value={c.status} disabled={!canEdit} aria-label={`Status de ${c.title}`} wrapperClassName="w-40" onChange={(e) => onMove(c.id, { status: e.target.value as StatusKey })}>
                  {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </Select>
              </td>
              <td className="px-4 py-2.5">{c.priority ? <Priority value={c.priority} /> : <span className="text-text-soft-400">—</span>}</td>
              <td className="px-4 py-2.5 text-paragraph-sm text-text-sub-600">{c.assignee ?? "—"}</td>
              <td className={`whitespace-nowrap px-4 py-2.5 text-paragraph-sm ${late(c) ? "text-error-base" : "text-text-sub-600"}`}>{c.due ? day(c.due) : "—"}</td>
            </tr>
          ))}
          {cards.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-paragraph-sm text-text-sub-600">Nenhuma tarefa com esses filtros.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function CalendarView({ cards, canEdit, onOpen, onNew }: { cards: TrackCard[]; canEdit: boolean; onOpen: (id: string) => void; onNew: (p: { due: string }) => void }) {
  const today = todayKey();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const shift = (d: number) => setYm(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7));
  const noDate = cards.filter((c) => !c.due).length;

  return (
    <div className="panel-edge overflow-hidden rounded-2xl bg-bg-white-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stroke-soft-200 px-4 py-2.5">
        <h3 className="text-label-md text-text-strong-950">{MONTHS[m - 1]} de {y}</h3>
        <div className="flex items-center gap-2">
          {noDate > 0 && <span className="text-paragraph-xs text-text-sub-600">{noDate} sem prazo</span>}
          <Button variant="outline" size="icon" aria-label="Mês anterior" onClick={() => shift(-1)}><RiArrowLeftSLine className="size-4" /></Button>
          <Button variant="outline" size="icon" aria-label="Próximo mês" onClick={() => shift(1)}><RiArrowRightSLine className="size-4" /></Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[40rem] grid-cols-7">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((w) => <div key={w} className="bg-bg-weak-50 px-2 py-1.5 text-label-xs uppercase text-text-soft-400">{w}</div>)}
          {cells.map((d, i) => {
            const key = d ? `${ym}-${String(d).padStart(2, "0")}` : "";
            return (
              <div key={i} className={`group min-h-24 space-y-1 border-r border-t border-stroke-soft-200 p-1.5 ${d ? "" : "bg-bg-weak-50"}`}>
                {d && (
                  <div className="flex items-center justify-between">
                    <span className={`flex size-6 items-center justify-center rounded-full text-paragraph-xs tabular-nums ${key === today ? "bg-bg-strong-950 text-text-white-0" : "text-text-sub-600"}`}>{d}</span>
                    {canEdit && (
                      <button type="button" aria-label={`Nova tarefa em ${day(key)}`} onClick={() => onNew({ due: key })} className="text-text-soft-400 opacity-0 hover:text-text-strong-950 focus-visible:opacity-100 group-hover:opacity-100">
                        <RiAddLine className="size-4" />
                      </button>
                    )}
                  </div>
                )}
                {d && cards.filter((c) => c.due === key).map((c) => (
                  <button key={c.id} type="button" onClick={() => onOpen(c.id)} className={`block w-full truncate rounded-md px-1.5 py-1 text-left text-label-xs ${STAGE_PILL[c.stage]} ${c.done ? "line-through opacity-60" : ""}`}>{c.title}</button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NewTaskDialog({ preset, act, error, onClose }: { preset: Partial<{ stage: StageKey; status: StatusKey; due: string }>; act: Act; error: string | null; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<StageKey>(preset.stage ?? "preview1");
  const [status, setStatus] = useState<StatusKey>(preset.status ?? "todo");
  const [priority, setPriority] = useState("");
  const [due, setDue] = useState(preset.due ?? "");
  const [assignee, setAssignee] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!title.trim() || busy) return;
    setBusy(true);
    if (await act({ action: "addCard", title, stage, status, priority, due, assignee })) onClose();
    setBusy(false);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Nova tarefa"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={create} disabled={busy || !title.trim()}>{busy ? "Criando…" : "Criar tarefa"}</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Título">
          <input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} className={`${inputClass} w-full`} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Etapa">
            <Select value={stage} wrapperClassName="w-full" onChange={(e) => setStage(e.target.value as StageKey)}>
              {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={status} wrapperClassName="w-full" onChange={(e) => setStatus(e.target.value as StatusKey)}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Prioridade">
            <Select value={priority} wrapperClassName="w-full" onChange={(e) => setPriority(e.target.value)}>
              <option value="">Sem prioridade</option>
              {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </Select>
          </Field>
          <Field label="Prazo">
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${inputClass} w-full`} />
          </Field>
        </div>
        <Field label="Responsável">
          <input value={assignee} maxLength={40} onChange={(e) => setAssignee(e.target.value)} className={`${inputClass} w-full`} />
        </Field>
        {error && <p role="alert" className="text-paragraph-xs text-error-base">{error}</p>}
      </div>
    </Modal>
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
  const set = (patch: Partial<TrackCard>) => {
    optimistic(card.id, patch);
    void save(patch);
  };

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
          {canEdit && !card.done && (
            <Button variant="outline" onClick={() => set({ status: "done", done: true })}>
              <RiCheckboxCircleLine className="size-4" />
              Concluir
            </Button>
          )}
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
        <div className="grid grid-cols-2 gap-3">
          <Field label="Etapa">
            <Select value={card.stage} disabled={!canEdit} wrapperClassName="w-full" onChange={(e) => set({ stage: e.target.value as StageKey })}>
              {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={card.status} disabled={!canEdit} wrapperClassName="w-full" onChange={(e) => set({ status: e.target.value as StatusKey, done: e.target.value === "done" })}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Prioridade">
            <Select value={card.priority ?? ""} disabled={!canEdit} wrapperClassName="w-full" onChange={(e) => set({ priority: (e.target.value || null) as PriorityKey | null })}>
              <option value="">Sem prioridade</option>
              {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </Select>
          </Field>
          <Field label="Prazo">
            <input type="date" value={card.due ?? ""} disabled={!canEdit} onChange={(e) => set({ due: e.target.value || null })} className={`${inputClass} w-full`} />
          </Field>
        </div>
        <Field label="Responsável">
          <input value={assignee} disabled={!canEdit} maxLength={40} onChange={(e) => setAssignee(e.target.value)} onBlur={() => assignee !== (card.assignee ?? "") && save({ assignee })} className={`${inputClass} w-full`} />
        </Field>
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
