// Acompanhamento da produção de cada website. Seguro para importar no cliente.
export const STAGES = [
  { key: "preview1", label: "Preview 1", hint: "Rascunho: design, Frankenstein e Framer" },
  { key: "preview2", label: "Preview 2", hint: "Alterações no Framer" },
  { key: "final", label: "Final", hint: "Otimização, conferência e handover" },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];
export const isStage = (v: unknown): v is StageKey => STAGES.some((s) => s.key === v);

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
