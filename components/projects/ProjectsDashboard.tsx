"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiAddLine, RiCheckLine } from "@remixicon/react";
import AddSiteBar from "@/components/AddSiteBar";
import SiteIcon from "@/components/SiteIcon";
import DonutChart from "@/components/charts/DonutChart";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { EmptyState, Segmented } from "@/components/ui/Page";
import { formatDay } from "@/lib/format";
import { STAGES, progressOf, todayKey, type StageKey } from "@/lib/trackingTypes";
import type { CardSummary } from "@/lib/tracking";

export interface Project {
  id: string;
  name: string;
  url: string;
  folder: string | null;
  canEdit: boolean;
  performance: number | null;
  seo: number | null;
  geo: number | null;
}

const PERIODS = [
  { key: "today", label: "Hoje" },
  { key: "week", label: "Esta semana" },
  { key: "month", label: "Este mês" },
  { key: "all", label: "Tudo" },
] as const;
type Period = (typeof PERIODS)[number]["key"];

const PASTEL: Record<StageKey, string> = {
  preview1: "bg-information-lighter",
  preview2: "bg-warning-lighter",
  final: "bg-success-lighter",
};

const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const day = (k: string) => formatDay(`${k}T12:00:00Z`);

function lastDay(period: Period, today: string) {
  if (period === "today") return today;
  const d = new Date(`${today}T12:00:00Z`);
  if (period === "week") return addDays(today, 6 - d.getUTCDay());
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
}

function Panel({ title, aside, children, className = "" }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`panel-edge min-w-0 rounded-2xl bg-bg-white-0 p-4 sm:p-5 ${className}`}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-label-lg text-text-strong-950">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

function Score({ label, value }: { label: string; value: number | null }) {
  const tone = value === null ? "text-text-soft-400" : value >= 90 ? "text-success-base" : value >= 50 ? "text-warning-base" : "text-error-base";
  return (
    <span className="text-paragraph-xs text-text-sub-600">
      {label} <strong className={`font-medium tabular-nums ${tone}`}>{value ?? "—"}</strong>
    </span>
  );
}

export default function ProjectsDashboard({ projects, cards: initial, myNames, folders, canCreate, owner }: { projects: Project[]; cards: CardSummary[]; myNames: string[]; folders: { id: string; name: string }[]; canCreate: boolean; owner: boolean }) {
  const [cards, setCards] = useState(initial);
  const [period, setPeriod] = useState<Period>("all");
  const [mine, setMine] = useState(false);
  const [stage, setStage] = useState<"" | StageKey | "done">("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const today = todayKey();
  const byId = new Map(projects.map((p) => [p.id, p]));
  const withProgress = projects.map((p) => ({ ...p, progress: progressOf(cards.filter((c) => c.siteId === p.id)) }));

  const scoped = cards.filter((c) => !mine || (c.assignee && myNames.includes(c.assignee.trim().toLowerCase())));
  // nos períodos entram as tarefas que vencem até o fim deles, incluindo as já atrasadas
  const tasks = scoped
    .filter((c) => !c.done && (period === "all" || (c.due !== null && c.due <= lastDay(period, today))))
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const ongoing = tasks.filter((c) => c.status === "doing" || c.status === "review").length;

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

  const inProgress = withProgress.filter((p) => p.progress.started && !p.progress.finished);
  const finished = withProgress.filter((p) => p.progress.finished).length;
  const idle = withProgress.filter((p) => !p.progress.started).length;
  const bars = inProgress
    .map((p) => {
      const done = p.progress.stages.reduce((a, s) => a + s.done, 0);
      const total = p.progress.stages.reduce((a, s) => a + s.total, 0);
      return { id: p.id, name: p.name, done, total, pct: Math.round((done / total) * 100) };
    })
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6);
  const next = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(today, i);
    return { key, n: scoped.filter((c) => !c.done && c.due === key).length };
  });
  const peak = Math.max(1, ...next.map((d) => d.n));
  const overdue = scoped.filter((c) => !c.done && c.due && c.due < today).length;

  const list = withProgress
    .filter((p) => !stage || (stage === "done" ? p.progress.finished : p.progress.current?.key === stage))
    .sort((a, b) => Number(a.progress.finished) - Number(b.progress.finished) || Number(b.progress.started) - Number(a.progress.started));
  const filters = [{ key: "" as const, label: "Todos" }, ...STAGES.map((s) => ({ key: s.key, label: s.label })), { key: "done" as const, label: "Concluídos" }];

  return (
    <div className="space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-paragraph-sm text-text-sub-600">Acompanhe e gerencie seus projetos</p>
          <h1 className="mt-1 text-title-h4 text-text-strong-950">Projetos</h1>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div className="max-w-full overflow-x-auto">
            <Segmented label="Período" items={PERIODS.map((p) => ({ label: p.label, href: "#", active: period === p.key }))} onSelect={(i) => setPeriod(PERIODS[i].key)} />
          </div>
          {canCreate && (
            <Button onClick={() => setCreating(true)}>
              <RiAddLine className="size-4" />
              Novo projeto
            </Button>
          )}
        </div>
      </header>

      {error && <p role="alert" className="text-paragraph-sm text-error-base">{error}</p>}

      <div className="grid items-start gap-4 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel
          title="Tarefas"
          aside={<Segmented label="De quem" items={[{ label: "Todas", href: "#", active: !mine }, { label: "Minhas", href: "#", active: mine }]} onSelect={(i) => setMine(i === 1)} />}
        >
          <p className="mb-3 text-paragraph-xs text-text-sub-600">
            {tasks.length} {tasks.length === 1 ? "tarefa aberta" : "tarefas abertas"} · {ongoing} em andamento
          </p>
          {tasks.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-stroke-soft-200 px-4 py-8 text-center text-paragraph-sm text-text-sub-600">
              {mine ? "Nenhuma tarefa aberta em que você é responsável." : period === "all" ? "Nenhuma tarefa aberta." : "Nada com prazo neste período."}
            </p>
          ) : (
            <ul className="max-h-[34rem] space-y-2 overflow-y-auto">
              {tasks.map((c) => {
                const p = byId.get(c.siteId)!;
                return (
                  <li key={c.id} className={`flex items-center gap-3 rounded-2xl p-3 ${PASTEL[c.stage]}`}>
                    <SiteIcon url={p.url} name={p.name} size={36} />
                    <Link href={`/site/${p.id}/acompanhamento`} className="min-w-0 flex-1">
                      <span className="block truncate text-label-sm text-text-strong-950">{c.title}</span>
                      <span className="block truncate text-paragraph-xs text-text-sub-600">
                        {p.name} · {STAGES.find((s) => s.key === c.stage)!.label}
                      </span>
                      {c.due && <span className={`block text-paragraph-xs ${c.due < today ? "text-error-base" : "text-text-sub-600"}`}>{c.due < today ? "Atrasada: " : "Prazo: "}{c.due === today ? "hoje" : day(c.due)}</span>}
                    </Link>
                    {p.canEdit && (
                      <button type="button" aria-label={`Concluir ${c.title}`} title="Concluir" onClick={() => complete(c)} className="group flex size-7 flex-shrink-0 items-center justify-center rounded-full border border-stroke-sub-300 bg-bg-white-0 hover:border-bg-strong-950">
                        <RiCheckLine className="size-4 text-text-strong-950 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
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
          <Panel title="Progresso em andamento">
            {bars.length === 0 ? (
              <p className="text-paragraph-sm text-text-sub-600">Nenhum projeto em andamento. Abra um projeto e inicie o acompanhamento.</p>
            ) : (
              <ul className="space-y-3">
                {bars.map((b) => (
                  <li key={b.id}>
                    <Link href={`/site/${b.id}/acompanhamento`} className="block">
                      <span className="flex justify-between gap-2 text-paragraph-xs">
                        <span className="truncate text-text-strong-950">{b.name}</span>
                        <span className="tabular-nums text-text-sub-600">{b.done}/{b.total} · {b.pct}%</span>
                      </span>
                      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-bg-soft-200">
                        <span className="block h-full rounded-full bg-bg-strong-950" style={{ width: `${b.pct}%` }} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Prazos dos próximos 14 dias" className="lg:col-span-2" aside={overdue > 0 ? <Badge tone="destructive">{overdue} {overdue === 1 ? "atrasada" : "atrasadas"}</Badge> : undefined}>
            <ol className="flex h-36 items-end gap-1.5" aria-label="Tarefas abertas por dia de prazo">
              {next.map((d) => (
                <li key={d.key} title={`${day(d.key)}: ${d.n}`} aria-label={`${day(d.key)}: ${d.n} tarefas`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  {d.n > 0 && <span className="text-paragraph-xs tabular-nums text-text-strong-950">{d.n}</span>}
                  <span className={`w-full max-w-8 rounded-t-md ${d.n ? "bg-bg-strong-950" : "bg-bg-soft-200"}`} style={{ height: d.n ? `${(d.n / peak) * 70}%` : "4px" }} />
                  <span className="text-[10px] tabular-nums text-text-soft-400">{d.key.slice(8)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-label-lg text-text-strong-950">Todos os projetos</h2>
          <div className="max-w-full overflow-x-auto">
            <Segmented label="Etapa" items={filters.map((f) => ({ label: f.label, href: "#", active: stage === f.key }))} onSelect={(i) => setStage(filters[i].key)} />
          </div>
        </div>
        {list.length === 0 ? (
          <EmptyState title={projects.length ? "Nenhum projeto nesta etapa" : "Nenhum projeto ainda"}>{projects.length ? "Escolha outra etapa." : "Crie o primeiro projeto. O link do site é opcional."}</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {list.map((p) => (
              <li key={p.id} className="panel-edge min-w-0 rounded-2xl bg-bg-white-0 p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/site/${p.id}/acompanhamento`} className="flex min-w-0 items-center gap-2.5">
                    <SiteIcon url={p.url} name={p.name} size={32} />
                    <span className="min-w-0">
                      <span className="block truncate text-label-md text-text-strong-950 hover:underline">{p.name}</span>
                      <span className="block truncate text-paragraph-xs text-text-sub-600">{p.folder ?? "Sem workspace"}{p.url ? "" : " · sem link"}</span>
                    </span>
                  </Link>
                  <Badge tone={p.progress.finished ? "success" : p.progress.started ? "info" : "neutral"}>{p.progress.finished ? "Concluído" : p.progress.current?.label ?? "Não iniciado"}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {p.progress.stages.map((s) => {
                    const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
                    return (
                      <span key={s.key} className="min-w-0">
                        <span className="flex justify-between gap-1 text-paragraph-xs text-text-sub-600">
                          <span className="truncate">{s.label}</span>
                          {s.total > 0 && <span className="tabular-nums">{s.done}/{s.total}</span>}
                        </span>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-bg-soft-200">
                          <span className={`block h-full rounded-full ${pct === 100 ? "bg-success-base" : "bg-bg-strong-950"}`} style={{ width: `${pct}%` }} />
                        </span>
                      </span>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stroke-soft-200 pt-3">
                  {p.url ? (
                    <>
                      <Link href={`/site/${p.id}/performance`} className="hover:underline"><Score label="Desempenho" value={p.performance} /></Link>
                      <Link href={`/site/${p.id}/performance`} className="hover:underline"><Score label="SEO" value={p.seo} /></Link>
                      <Link href={`/site/${p.id}/geo`} className="hover:underline"><Score label="GEO" value={p.geo} /></Link>
                    </>
                  ) : p.canEdit ? (
                    <Link href={`/site/${p.id}/settings?config=1`} className="text-paragraph-xs text-text-sub-600 underline underline-offset-2">Adicionar o link do site para medir desempenho, SEO e GEO</Link>
                  ) : (
                    <span className="text-paragraph-xs text-text-soft-400">Sem link do site</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {creating && (
        <Modal open onClose={() => setCreating(false)} title="Novo projeto" description="O link do site é opcional e pode ser adicionado depois.">
          <AddSiteBar bare folders={folders} defaultFolderId={owner ? undefined : folders[0]?.id} onDone={(id) => router.push(`/site/${id}/acompanhamento`)} />
        </Modal>
      )}
    </div>
  );
}
