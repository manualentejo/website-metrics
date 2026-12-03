import Link from "next/link";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import SiteIcon from "@/components/SiteIcon";
import Badge from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState, Page, Segmented } from "@/components/ui/Page";
import { getViewer } from "@/lib/access";
import { visibleSites } from "@/lib/insights";
import { getAllCardStates } from "@/lib/tracking";
import { STAGES, progressOf } from "@/lib/trackingTypes";

export const dynamic = "force-dynamic";

const FILTERS = [{ key: "", label: "Todos" }, ...STAGES.map((s) => ({ key: s.key as string, label: s.label })), { key: "done", label: "Concluídos" }];

/** Visão geral da produção: em que etapa está cada website. */
export default async function TrackingPage({ searchParams }: { searchParams: Promise<{ etapa?: string }> }) {
  const { etapa = "" } = await searchParams;
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const [sites, states] = await Promise.all([visibleSites(viewer), getAllCardStates()]);

  const rows = sites
    .map((s) => ({ site: s, p: progressOf(states.filter((c) => c.siteId === s.id)) }))
    .filter((r) => !etapa || (etapa === "done" ? r.p.finished : r.p.current?.key === etapa))
    // em produção primeiro, depois os não iniciados, e os concluídos no fim
    .sort((a, b) => Number(a.p.finished) - Number(b.p.finished) || Number(b.p.started) - Number(a.p.started));

  return (
    <AppShell active="acompanhamento">
      <Page title="Acompanhamento">
        <div className="max-w-full overflow-x-auto">
          <Segmented label="Etapa" items={FILTERS.map((f) => ({ label: f.label, href: f.key ? `/acompanhamento?etapa=${f.key}` : "/acompanhamento", active: etapa === f.key }))} />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="Nenhum website nesta etapa">Escolha outra etapa ou inicie o acompanhamento em um site.</EmptyState>
        ) : (
          <Card>
            <ul className="divide-y divide-stroke-soft-200">
              {rows.map(({ site, p }) => (
                <li key={site.id}>
                  <Link href={`/site/${site.id}/acompanhamento`} className="grid items-center gap-3 px-4 py-3 transition hover:bg-[color:var(--accent-soft)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_8rem] sm:px-5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <SiteIcon url={site.url} name={site.name} size={28} />
                      <span className="truncate text-label-md text-text-strong-950">{site.name}</span>
                    </span>
                    <span className="grid grid-cols-3 gap-2">
                      {p.stages.map((s) => {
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
                    </span>
                    <span className="justify-self-start sm:justify-self-end">
                      <Badge tone={p.finished ? "success" : p.started ? "info" : "neutral"}>{p.finished ? "Concluído" : p.current?.label ?? "Não iniciado"}</Badge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Page>
    </AppShell>
  );
}
