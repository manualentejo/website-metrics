import { RiArrowLeftSLine, RiArrowRightSLine, RiDownloadLine } from "@remixicon/react";
import Link from "next/link";
import { redirect } from "next/navigation";

import AppShell from "@/components/AppShell";
import { Card } from "@/components/ui/Card";
import { buttonClass } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import CopyReportLink from "@/components/CopyReportLink";
import TrendIndicator from "@/components/charts/TrendIndicator";
import { getDevice } from "@/lib/device";
import { formatDay } from "@/lib/format";
import { getViewer } from "@/lib/access";
import { getSettings } from "@/lib/settings";
import { loadReportLog } from "@/lib/insights";
import { endOfDayBrt, todayBrt } from "@/lib/reportPdf";

export const dynamic = "force-dynamic";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DAY = 24 * 60 * 60 * 1000;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const viewer = await getViewer();
  if (!viewer) redirect("/login");

  const today = todayBrt();
  const ym = /^\d{4}-\d{2}$/.test(m ?? "") ? m! : today.slice(0, 7);
  const [year, month] = ym.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const prev = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);

  const [settings, { log }] = await Promise.all([getSettings(), loadReportLog(viewer, 3000)]);
  const times = log.map((r) => r.ranAt.getTime());
  const available = (date: string) => {
    const end = endOfDayBrt(date).getTime();
    return times.some((t) => t <= end && t > end - 7 * DAY);
  };

  // Último relatório disponível e o que mudou desde o anterior (mesma regra do PDF: última análise de cada site).
  const device = await getDevice();
  let latestDate: string | null = null;
  for (let i = 0; i < 60 && !latestDate; i++) {
    const key = new Date(Date.parse(today) - i * DAY).toISOString().slice(0, 10);
    if (new Date(`${key}T12:00:00Z`).getUTCDay() === settings.weekday && available(key)) latestDate = key;
  }
  const changes: { siteId: string; name: string; what: string; from: number; to: number }[] = [];
  const bySite = new Map<string, typeof log>();
  for (const r of log) if (r.strategy === device) bySite.set(r.siteId, [...(bySite.get(r.siteId) ?? []), r]);
  for (const list of bySite.values()) {
    const [now] = list;
    const before = list.find((r) => now.ranAt.getTime() - r.ranAt.getTime() >= 6 * DAY);
    if (!now || !before) continue;
    for (const [key, what] of [["performanceScore", "Desempenho"], ["seoScore", "SEO"]] as const) {
      const a = now[key];
      const b = before[key];
      if (typeof a === "number" && typeof b === "number" && Math.abs(a - b) >= 3) changes.push({ siteId: now.siteId, name: now.site.name, what, from: b, to: a });
    }
  }
  changes.sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from));

  const cells: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <AppShell active="relatorios">
      <Page
        title="Relatórios"
        actions={
          <div className="flex items-center gap-1">
            <Link href={`/relatorios?m=${prev}`} aria-label="Mês anterior" className={buttonClass("outline", "icon")}>
              <RiArrowLeftSLine className="h-4 w-4" />
            </Link>
            <span className="w-36 text-center text-paragraph-sm font-medium">{MONTHS[month - 1]} de {year}</span>
            <Link href={`/relatorios?m=${next}`} aria-label="Próximo mês" className={buttonClass("outline", "icon")}>
              <RiArrowRightSLine className="h-4 w-4" />
            </Link>
          </div>
        }
        width="max-w-5xl"
      >
        {latestDate && (
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-label-md text-text-strong-950">Relatório de {formatDay(`${latestDate}T12:00:00Z`)}</h2>
                <p className="mt-0.5 text-paragraph-xs text-text-sub-600">Gerado às {String(settings.hour).padStart(2, "0")}:00 (Brasília)</p>
              </div>
              <div className="flex items-center gap-2">
                <CopyReportLink date={latestDate} label />
                <a href={`/api/reports/pdf?date=${latestDate}`} className={buttonClass("primary", "sm")}>
                  <RiDownloadLine className="h-3.5 w-3.5" />
                  PDF
                </a>
              </div>
            </div>
            {changes.length > 0 && (
              <div className="mt-4 border-t border-stroke-soft-200 pt-3">
                <p className="mb-2 text-label-xs uppercase tracking-wide text-text-soft-400">Mudou desde o relatório anterior</p>
                <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                  {changes.slice(0, 8).map((c) => (
                    <li key={`${c.siteId}-${c.what}`}>
                      <Link href={`/site/${c.siteId}/performance${c.what === "SEO" ? "?cat=seo" : ""}`} className="flex items-center justify-between gap-3 rounded-md py-1 text-paragraph-sm hover:bg-[color:var(--accent-soft)]">
                        <span className="min-w-0 truncate text-text-strong-950">
                          {c.name} <span className="text-text-sub-600">· {c.what}</span>
                        </span>
                        <TrendIndicator current={c.to} previous={c.from} goodWhen="up" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-stroke-soft-200 bg-bg-weak-50 text-paragraph-xs font-medium uppercase tracking-wider text-text-sub-600">
            {WEEKDAYS.map((w) => (
              <div key={w} className="px-3 py-2">{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, i) => {
              if (day === null) return <div key={i} className="min-h-24 border-b border-r border-stroke-soft-200 bg-bg-weak-50" />;
              const date = `${ym}-${String(day).padStart(2, "0")}`;
              const isReportDay = i % 7 === settings.weekday;
              const ready = isReportDay && date <= today && available(date);
              return (
                <div
                  key={i}
                  className={`flex min-h-24 flex-col gap-1.5 border-b border-r border-stroke-soft-200 p-2 ${date === today ? "bg-bg-weak-50/50" : ""}`}
                >
                  <span className={`text-paragraph-xs tabular-nums ${date === today ? "font-semibold text-text-strong-950" : "text-text-sub-600"}`}>{day}</span>
                  {isReportDay &&
                    (ready ? (
                      <div className="flex items-center gap-1">
                        <a href={`/api/reports/pdf?date=${date}`} className={buttonClass("primary", "sm", "flex-1")}>
                          <RiDownloadLine className="h-3.5 w-3.5" />
                          PDF
                        </a>
                        <CopyReportLink date={date} />
                      </div>
                    ) : date > today ? (
                      <>
                        <span className="text-paragraph-xs text-text-sub-600">Agendado</span>
                        {available(today) && new Date(date).getTime() - new Date(today).getTime() <= 7 * DAY && (
                          <a href={`/api/reports/pdf?date=${today}`} className={buttonClass("outline", "sm", "w-full")}>
                            <RiDownloadLine className="h-3.5 w-3.5" />
                            Prévia
                          </a>
                        )}
                      </>
                    ) : (
                      <span className="text-paragraph-xs text-text-sub-600">Sem dados</span>
                    ))}
                </div>
              );
            })}
          </div>
        </Card>
        <p className="text-paragraph-xs text-text-sub-600">{`Todo(a) ${WEEKDAYS[settings.weekday]} às ${String(settings.hour).padStart(2, "0")}:00 (Brasília) o relatório da semana fica disponível em PDF, com todos os sites.`}</p>
      </Page>
    </AppShell>
  );
}
