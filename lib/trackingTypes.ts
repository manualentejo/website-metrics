// Acompanhamento da produção de cada website. Seguro para importar no cliente.
export const STAGES = [
  { key: "preview1", label: "Preview 1", hint: "Rascunho: design, Frankenstein e Framer" },
  { key: "preview2", label: "Preview 2", hint: "Alterações no Framer" },
  { key: "final", label: "Final", hint: "Otimização, conferência e handover" },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];
export const isStage = (v: unknown): v is StageKey => STAGES.some((s) => s.key === v);

export const STATUSES = [
  { key: "todo", label: "A fazer", pill: "bg-bg-soft-200 text-text-strong-950" },
  { key: "doing", label: "Em andamento", pill: "bg-warning-lighter text-warning-base" },
  { key: "review", label: "Em revisão", pill: "bg-feature-lighter text-feature-base" },
  { key: "done", label: "Concluído", pill: "bg-success-lighter text-success-base" },
] as const;
export type StatusKey = (typeof STATUSES)[number]["key"];
export const isStatus = (v: unknown): v is StatusKey => STATUSES.some((s) => s.key === v);

export const PRIORITIES = [
  { key: "urgent", label: "Urgente", cls: "bg-error-lighter text-error-base" },
  { key: "medium", label: "Média", cls: "bg-feature-lighter text-feature-base" },
  { key: "low", label: "Baixa", cls: "bg-success-lighter text-success-base" },
] as const;
export type PriorityKey = (typeof PRIORITIES)[number]["key"];
export const isPriority = (v: unknown): v is PriorityKey => PRIORITIES.some((p) => p.key === v);

export const STAGE_PILL: Record<StageKey, string> = {
  preview1: "bg-information-lighter text-information-base",
  preview2: "bg-warning-lighter text-warning-base",
  final: "bg-success-lighter text-success-base",
};

/** Hoje em Brasília, no formato YYYY-MM-DD (o mesmo dos prazos). */
export const todayKey = (now = new Date()) => new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

export interface TrackItem {
  id: string;
  text: string;
  done: boolean;
}
export interface TrackComment {
  id: string;
  authorEmail: string;
  authorName: string;
  text: string;
  at: string;
}
export interface TrackCard {
  id: string;
  siteId: string;
  stage: StageKey;
  title: string;
  description: string;
  assignee: string | null;
  due: string | null; // YYYY-MM-DD
  done: boolean;
  status: StatusKey;
  priority: PriorityKey | null;
  items: TrackItem[];
  comments: TrackComment[];
}

export interface StageProgress {
  done: number;
  total: number;
}

export function progressOf(cards: { stage: StageKey; done: boolean }[]) {
  const stages = STAGES.map((s) => {
    const list = cards.filter((c) => c.stage === s.key);
    return { ...s, done: list.filter((c) => c.done).length, total: list.length };
  });
  const current = stages.find((s) => s.total > 0 && s.done < s.total) ?? null;
  const finished = cards.length > 0 && !current;
  return { stages, current, finished, started: cards.length > 0 };
}
