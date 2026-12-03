"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiAddLine, RiCheckLine, RiExternalLinkLine, RiLinkM, RiTaskLine } from "@remixicon/react";
import AddSiteBar from "@/components/AddSiteBar";
import SiteIcon from "@/components/SiteIcon";
import DonutChart from "@/components/charts/DonutChart";
import ClickUpDialog, { type ClickUpState } from "@/components/projects/ClickUpDialog";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { Page, Segmented } from "@/components/ui/Page";
import { formatDay } from "@/lib/format";
import { STAGES, progressOf, todayKey, type StageKey } from "@/lib/trackingTypes";
import type { CardSummary } from "@/lib/tracking";
import type { ClickUpTask } from "@/lib/clickupTypes";

export interface Project {
  id: string;
  name: string;
  url: string;
  canEdit: boolean;
}

const PERIODS = [
  { key: "today", label: "Hoje" },
  { key: "week", label: "Esta semana" },
  { key: "month", label: "Este mês" },
  { key: "all", label: "Tudo" },
] as const;
type Period = (typeof PERIODS)[number]["key"];

const SOURCES = [
  { key: "all", label: "Todas" },
  { key: "mine", label: "Minhas" },
  { key: "clickup", label: "ClickUp" },
] as const;
type Source = (typeof SOURCES)[number]["key"];

const PASTEL: Record<StageKey, string> = {
  preview1: "bg-information-lighter",
  preview2: "bg-warning-lighter",
  final: "bg-success-lighter",
};

const CU_PRIORITY: Record<string, string> = { urgent: "Urgente", high: "Alta", normal: "Normal", low: "Baixa" };

const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const day = (k: string) => formatDay(`${k}T12:00:00Z`);

function lastDay(period: Period, today: string) {
  if (period === "today") return today;
  const d = new Date(`${today}T12:00:00Z`);
  if (period === "week") return addDays(today, 6 - d.getUTCDay());
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
}

/** Tarefa do app ou do ClickUp, no mesmo formato de linha. */
type Item = { key: string; title: string; due: string | null; mine: boolean } & ({ from: "app"; card: CardSummary } | { from: "clickup"; task: ClickUpTask });

function Panel({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel-edge min-w-0 rounded-2xl bg-bg-white-0 p-4 sm:p-5">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-label-lg text-text-strong-950">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export default function ProjectsDashboard({ projects, cards: initial, myNames, folders, canCreate, owner, clickUpResult }: { projects: Project[]; cards: CardSummary[]; myNames: string[]; folders: { id: string; name: string }[]; canCreate: boolean; owner: boolean; clickUpResult: string | null }) {
  const [cards, setCards] = useState(initial);
  const [period, setPeriod] = useState<Period>("all");
  const [source, setSource] = useState<Source>("all");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(clickUpResult === "erro" ? "O login com o ClickUp não foi concluído. Tente de novo." : null);
  const [clickUp, setClickUp] = useState<(ClickUpState & { tasks: ClickUpTask[] }) | null>(null);
  const [dialog, setDialog] = useState(false);
  const router = useRouter();

  // o ClickUp carrega depois, para a página não esperar por um serviço externo
  const loadClickUp = useCallback(async () => {
    const res = await fetch("/api/clickup", { cache: "no-store" }).catch(() => null);
    const data = res?.ok ? await res.json().catch(() => null) : null;
    setClickUp(data ?? { oauth: false, connected: false, username: null, tasks: [], error: "Não foi possível carregar o ClickUp." });
  }, []);
  useEffect(() => {
    void loadClickUp();
  }, [loadClickUp]);

  const today = todayKey();
  const byId = new Map(projects.map((p) => [p.id, p]));
  const items: Item[] = [
    ...cards.filter((c) => !c.done).map((c): Item => ({ key: c.id, title: c.title, due: c.due, mine: !!c.assignee && myNames.includes(c.assignee.trim().toLowerCase()), from: "app", card: c })),
    ...(clickUp?.tasks ?? []).map((t): Item => ({ key: `cu-${t.id}`, title: t.name, due: t.due, mine: true, from: "clickup", task: t })),
  ];
  const scoped = items.filter((i) => source === "all" || (source === "mine" ? i.mine : i.from === "clickup"));
  // nos períodos entram as tarefas que vencem até o fim deles, incluindo as já atrasadas
  const tasks = scoped.filter((i) => period === "all" || (i.due !== null && i.due <= lastDay(period, today))).sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const groups = [
    { label: "Atrasadas", list: tasks.filter((i) => i.due && i.due < today) },
    { label: "Hoje", list: tasks.filter((i) => i.due === today) },
    { label: "Próximas", list: tasks.filter((i) => i.due && i.due > today) },
    { label: "Sem prazo", list: tasks.filter((i) => !i.due) },
  ].filter((g) => g.list.length);

  async function complete(c: CardSummary) {
    setError(null);
    setCards((all) => all.map((x) => (x.id === c.id ? { ...x, done: true, status: "done" } : x)));
    const res = await fetch(`/api/sites/${c.siteId}/track`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "updateCard", cardId: c.id, status: "done" }) }).catch(() => null);
    if (!res?.ok) {
      setCards((all) => all.map((x) => (x.id === c.id ? c : x)));
      return setError("Não foi possível concluir a tarefa.");
    }
    router.refresh();
  }

  const progress = projects.map((p) => ({ ...p, progress: progressOf(cards.filter((c) => c.siteId === p.id)) }));
  const inProgress = progress.filter((p) => p.progress.started && !p.progress.finished);
  const finished = progress.filter((p) => p.progress.finished).length;
  const idle = progress.filter((p) => !p.progress.started).length;
  const bars = inProgress
    .map((p) => {
      const done = p.progress.stages.reduce((a, s) => a + s.done, 0);
      const total = p.progress.stages.reduce((a, s) => a + s.total, 0);
      return { id: p.id, name: p.name, url: p.url, stage: p.progress.current?.label ?? "", done, total, pct: Math.round((done / total) * 100) };
    })
    .sort((a, b) => b.pct - a.pct);
  const next = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(today, i);
    return { key, n: scoped.filter((t) => t.due === key).length };
  });
  const peak = Math.max(1, ...next.map((d) => d.n));
  const overdue = scoped.filter((t) => t.due && t.due < today).length;

  function row(i: Item) {
    const dueText = i.due ? (i.due === today ? "hoje" : day(i.due)) : null;
    const dueCls = i.due && i.due < today ? "text-error-base" : "text-text-sub-600";
    if (i.from === "clickup") {
      const t = i.task;
      return (
        <li key={i.key}>
          <a href={t.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-feature-lighter p-3">
            <span className="flex size-9 flex-shrink-0 items-center justify-center rounded-md bg-bg-white-0 text-feature-base"><RiTaskLine className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label-sm text-text-strong-950">{t.name}</span>
              <span className="block truncate text-paragraph-xs text-text-sub-600">
                ClickUp · {t.list}
                {t.priority ? ` · ${CU_PRIORITY[t.priority] ?? t.priority}` : ""}
              </span>
            </span>
            <span className="flex flex-shrink-0 flex-col items-end gap-1">
              {t.status && (
                <span className="inline-flex max-w-[9rem] items-center gap-1.5 rounded-md bg-bg-white-0 px-1.5 py-0.5 text-label-xs text-text-strong-950">
                  <span className="size-2 flex-shrink-0 rounded-full bg-bg-sub-300" style={t.statusColor ? { background: t.statusColor } : undefined} />
                  <span className="truncate">{t.status}</span>
                </span>
              )}
              {dueText && <span className={`text-paragraph-xs ${dueCls}`}>{dueText}</span>}
            </span>
            <RiExternalLinkLine className="size-4 flex-shrink-0 text-text-sub-600" />
          </a>
        </li>
      );
    }
    const c = i.card;
    const p = byId.get(c.siteId)!;
    return (
      <li key={i.key} className={`flex items-center gap-3 rounded-2xl p-3 ${PASTEL[c.stage]}`}>
        <SiteIcon url={p.url} name={p.name} size={36} />
        <Link href={`/site/${p.id}/acompanhamento`} className="min-w-0 flex-1">
          <span className="block truncate text-label-sm text-text-strong-950">{c.title}</span>
          <span className="block truncate text-paragraph-xs text-text-sub-600">
            {p.name} · {STAGES.find((s) => s.key === c.stage)!.label}
          </span>
        </Link>
        {dueText && <span className={`flex-shrink-0 text-paragraph-xs ${dueCls}`}>{dueText}</span>}
        {p.canEdit && (
          <button type="button" aria-label={`Concluir ${c.title}`} title="Concluir" onClick={() => complete(c)} className="group flex size-7 flex-shrink-0 items-center justify-center rounded-full border border-stroke-sub-300 bg-bg-white-0 hover:border-bg-strong-950">
            <RiCheckLine className="size-4 text-text-strong-950 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
          </button>
        )}
      </li>
    );
  }

  return (
    <Page
      title="Projetos"
      actions={
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div className="max-w-full overflow-x-auto">
            <Segmented label="Período" items={PERIODS.map((p) => ({ label: p.label, href: "#", active: period === p.key }))} onSelect={(i) => setPeriod(PERIODS[i].key)} />
          </div>
          {projects.length > 0 && (
            <Select value="" aria-label="Abrir projeto" wrapperClassName="w-44" onChange={(e) => e.target.value && router.push(`/site/${e.target.value}/acompanhamento`)}>
              <option value="">Abrir projeto…</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}
          <Button variant="outline" disabled={!clickUp} onClick={() => setDialog(true)}>
            <RiLinkM className="size-4" />
            {clickUp?.connected ? "ClickUp conectado" : "Conectar ClickUp"}
          </Button>
          {canCreate && (
            <Button onClick={() => setCreating(true)}>
              <RiAddLine className="size-4" />
              Novo projeto
            </Button>
          )}
        </div>
      }
    >
      {error && <p role="alert" className="text-paragraph-sm text-error-base">{error}</p>}
      {clickUp?.error && <p role="alert" className="text-paragraph-sm text-error-base">{clickUp.error}</p>}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Panel title="Tarefas" aside={<Segmented label="Origem" items={SOURCES.map((s) => ({ label: s.label, href: "#", active: source === s.key }))} onSelect={(i) => setSource(SOURCES[i].key)} />}>
          {clickUp && !clickUp.connected && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg-weak-50 p-3">
              <p className="text-paragraph-sm text-text-sub-600">Traga as tarefas do ClickUp em que você é responsável.</p>
              <Button variant="outline" size="sm" onClick={() => setDialog(true)}>Conectar ClickUp</Button>
            </div>
          )}
          {!clickUp && <p role="status" className="mb-3 text-paragraph-xs text-text-sub-600">Carregando o ClickUp…</p>}
          {groups.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-stroke-soft-200 px-4 py-10 text-center text-paragraph-sm text-text-sub-600">
              {period !== "all" ? "Nada com prazo neste período." : source === "mine" ? "Nenhuma tarefa aberta com você como responsável." : source === "clickup" ? "Nenhuma tarefa aberta do ClickUp." : "Nenhuma tarefa aberta."}
            </p>
          ) : (
            <div className="max-h-[40rem] space-y-4 overflow-y-auto">
              {groups.map((g) => (
                <section key={g.label}>
                  <h3 className="mb-1.5 flex items-center gap-2 text-label-xs uppercase tracking-wide text-text-soft-400">
                    {g.label}
                    <span className="tabular-nums">{g.list.length}</span>
                  </h3>
                  <ul className="space-y-2">{g.list.map(row)}</ul>
                </section>
              ))}
            </div>
          )}
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel title="Visão dos projetos">
            <DonutChart
              center={String(projects.length)}
              centerLabel={projects.length === 1 ? "projeto" : "projetos"}
              slices={[
                { label: "Em andamento", value: inProgress.length, tone: "warning" },
                { label: "Concluídos", value: finished, tone: "success" },
                { label: "Não iniciados", value: idle, tone: "info" },
              ]}
            />
          </Panel>
          {bars.length > 0 && (
            <Panel title="Em andamento">
              <ul className="max-h-72 space-y-3 overflow-y-auto">
                {bars.map((b) => (
                  <li key={b.id}>
                    <Link href={`/site/${b.id}/acompanhamento`} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-[color:var(--accent-soft)]">
                      <SiteIcon url={b.url} name={b.name} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between gap-2 text-paragraph-xs">
                          <span className="truncate text-text-strong-950">{b.name} · {b.stage}</span>
                          <span className="tabular-nums text-text-sub-600">{b.done}/{b.total}</span>
                        </span>
                        <span className="mt-1 block h-2 overflow-hidden rounded-full bg-bg-soft-200">
                          <span className="block h-full rounded-full bg-bg-strong-950" style={{ width: `${b.pct}%` }} />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title="Próximos 14 dias" aside={overdue > 0 ? <Badge tone="destructive">{overdue} {overdue === 1 ? "atrasada" : "atrasadas"}</Badge> : undefined}>
            {next.every((d) => !d.n) ? (
              <p className="text-paragraph-sm text-text-sub-600">Nenhum prazo nos próximos 14 dias.</p>
            ) : (
              <ol className="flex h-32 items-end gap-1" aria-label="Tarefas abertas por dia de prazo">
                {next.map((d) => (
                  <li key={d.key} title={`${day(d.key)}: ${d.n}`} aria-label={`${day(d.key)}: ${d.n} tarefas`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                    {d.n > 0 && <span className="text-paragraph-xs tabular-nums text-text-strong-950">{d.n}</span>}
                    <span className={`w-full max-w-7 rounded-t-md ${d.n ? "bg-bg-strong-950" : "bg-bg-soft-200"}`} style={{ height: d.n ? `${(d.n / peak) * 65}%` : "4px" }} />
                    <span className="text-[10px] tabular-nums text-text-soft-400">{d.key.slice(8)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>

      {dialog && clickUp && <ClickUpDialog state={clickUp} onClose={() => setDialog(false)} onChange={loadClickUp} />}
      {creating && (
        <Modal open onClose={() => setCreating(false)} title="Novo projeto" description="O link do site é opcional e pode ser adicionado depois.">
          <AddSiteBar bare folders={folders} defaultFolderId={owner ? undefined : folders[0]?.id} onDone={(id) => router.push(`/site/${id}/acompanhamento`)} />
        </Modal>
      )}
    </Page>
  );
}
