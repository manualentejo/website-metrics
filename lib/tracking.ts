import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import type { PriorityKey, StageKey, StatusKey, TrackCard } from "@/lib/trackingTypes";

let ensured = false;
async function ensure() {
  if (ensured) return;
  await db.execute(sql`CREATE TABLE IF NOT EXISTS track_cards (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    stage text NOT NULL,
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    assignee text,
    due date,
    done boolean NOT NULL DEFAULT false,
    position serial,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS track_cards_site ON track_cards (site_id)`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS track_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id uuid NOT NULL REFERENCES track_cards(id) ON DELETE CASCADE,
    text text NOT NULL,
    done boolean NOT NULL DEFAULT false,
    position serial
  )`);
  await db.execute(sql`CREATE TABLE IF NOT EXISTS track_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id uuid NOT NULL REFERENCES track_cards(id) ON DELETE CASCADE,
    author_email text NOT NULL,
    author_name text NOT NULL,
    text text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.execute(sql`ALTER TABLE track_cards ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'todo'`);
  await db.execute(sql`ALTER TABLE track_cards ADD COLUMN IF NOT EXISTS priority text`);
  // cartões concluídos antes de existir o status
  await db.execute(sql`UPDATE track_cards SET status = 'done' WHERE done AND status <> 'done'`);
  ensured = true;
}

type Row = Record<string, unknown>;
const rows = (r: unknown) => r as Row[];

export async function getBoard(siteId: string): Promise<TrackCard[]> {
  await ensure();
  const [cards, items, comments] = await Promise.all([
    db.execute(sql`SELECT id::text, stage, title, description, assignee, to_char(due, 'YYYY-MM-DD') AS due, done, status, priority FROM track_cards WHERE site_id = ${siteId}::uuid ORDER BY position`),
    db.execute(sql`SELECT i.id::text, i.card_id::text, i.text, i.done FROM track_items i JOIN track_cards c ON c.id = i.card_id WHERE c.site_id = ${siteId}::uuid ORDER BY i.position`),
    db.execute(sql`SELECT m.id::text, m.card_id::text, m.author_email, m.author_name, m.text, m.created_at FROM track_comments m JOIN track_cards c ON c.id = m.card_id WHERE c.site_id = ${siteId}::uuid ORDER BY m.created_at`),
  ]);
  return rows(cards).map((c) => ({
    id: String(c.id),
    siteId,
    stage: c.stage as StageKey,
    title: String(c.title),
    description: String(c.description ?? ""),
    assignee: (c.assignee as string | null) ?? null,
    due: (c.due as string | null) ?? null,
    done: Boolean(c.done),
    status: c.status as StatusKey,
    priority: (c.priority as PriorityKey | null) ?? null,
    items: rows(items).filter((i) => i.card_id === c.id).map((i) => ({ id: String(i.id), text: String(i.text), done: Boolean(i.done) })),
    comments: rows(comments)
      .filter((m) => m.card_id === c.id)
      .map((m) => ({ id: String(m.id), authorEmail: String(m.author_email), authorName: String(m.author_name), text: String(m.text), at: new Date(String(m.created_at)).toISOString() })),
  }));
}

export interface CardSummary {
  id: string;
  siteId: string;
  stage: StageKey;
  status: StatusKey;
  priority: PriorityKey | null;
  title: string;
  description: string;
  assignee: string | null;
  due: string | null;
  done: boolean;
}

/** Todos os cartões, sem subtarefas e comentários (para a página geral). */
export async function getAllCards(): Promise<CardSummary[]> {
  await ensure();
  return rows(await db.execute(sql`SELECT id::text, site_id::text AS site_id, stage, status, priority, title, description, assignee, to_char(due, 'YYYY-MM-DD') AS due, done FROM track_cards ORDER BY due NULLS LAST, position`)).map((r) => ({
    id: String(r.id),
    siteId: String(r.site_id),
    stage: r.stage as StageKey,
    status: r.status as StatusKey,
    priority: (r.priority as PriorityKey | null) ?? null,
    title: String(r.title),
    description: String(r.description ?? ""),
    assignee: (r.assignee as string | null) ?? null,
    due: (r.due as string | null) ?? null,
    done: Boolean(r.done),
  }));
}

// Modelo inicial: as três etapas da empresa, com um ponto de partida que dá para mudar à vontade.
const TEMPLATE: [StageKey, string, string[]][] = [
  ["preview1", "Design", ["Referências e direção visual", "Layout das páginas principais", "Aprovação interna"]],
  ["preview1", "Frankenstein", ["Montar o rascunho com as seções", "Textos e imagens provisórios"]],
  ["preview1", "Rascunho no Framer", ["Passar o design para o Framer", "Enviar o Preview 1 ao cliente"]],
  ["preview2", "Alterações no Framer", ["Aplicar o retorno do cliente", "Revisar computador e celular", "Enviar o Preview 2 ao cliente"]],
  ["final", "Otimização", ["Comprimir imagens", "Título e descrição (SEO)", "Rodar auditoria e conferir as notas"]],
  ["final", "Conferência final", ["Links e formulários", "Responsivo", "Domínio publicado"]],
  ["final", "Handover", ["Transferir o projeto para a conta do cliente", "Enviar instruções ao cliente"]],
];

export async function startTracking(siteId: string) {
  await ensure();
  const has = rows(await db.execute(sql`SELECT 1 FROM track_cards WHERE site_id = ${siteId}::uuid LIMIT 1`)).length;
  if (has) return;
  for (const [stage, title, items] of TEMPLATE) {
    const [card] = rows(await db.execute(sql`INSERT INTO track_cards (site_id, stage, title) VALUES (${siteId}::uuid, ${stage}, ${title}) RETURNING id::text`));
    for (const text of items) await db.execute(sql`INSERT INTO track_items (card_id, text) VALUES (${String(card.id)}::uuid, ${text})`);
  }
}

export async function addCard(siteId: string, c: { stage: StageKey; title: string; status?: StatusKey; priority?: PriorityKey | null; due?: string | null; assignee?: string | null }) {
  await ensure();
  const status = c.status ?? "todo";
  await db.execute(sql`INSERT INTO track_cards (site_id, stage, title, status, done, priority, due, assignee)
    VALUES (${siteId}::uuid, ${c.stage}, ${c.title}, ${status}, ${status === "done"}, ${c.priority ?? null}, ${c.due ?? null}::date, ${c.assignee ?? null})`);
}

export interface CardPatch {
  title?: string;
  description?: string;
  assignee?: string | null;
  due?: string | null;
  done?: boolean;
  stage?: StageKey;
  status?: StatusKey;
  priority?: PriorityKey | null;
}

// Todas as escritas filtram pelo site, para um id de outro site nunca ser alterado.
export async function updateCard(siteId: string, id: string, p: CardPatch) {
  await ensure();
  const where = sql`id = ${id}::uuid AND site_id = ${siteId}::uuid`;
  if (p.title !== undefined) await db.execute(sql`UPDATE track_cards SET title = ${p.title} WHERE ${where}`);
  if (p.description !== undefined) await db.execute(sql`UPDATE track_cards SET description = ${p.description} WHERE ${where}`);
  if (p.assignee !== undefined) await db.execute(sql`UPDATE track_cards SET assignee = ${p.assignee} WHERE ${where}`);
  if (p.due !== undefined) await db.execute(sql`UPDATE track_cards SET due = ${p.due}::date WHERE ${where}`);
  // status e "concluído" andam sempre juntos
  const status = p.status ?? (p.done === undefined ? undefined : p.done ? "done" : "todo");
  if (status !== undefined) await db.execute(sql`UPDATE track_cards SET status = ${status}, done = ${status === "done"} WHERE ${where}`);
  if (p.priority !== undefined) await db.execute(sql`UPDATE track_cards SET priority = ${p.priority} WHERE ${where}`);
  if (p.stage !== undefined) await db.execute(sql`UPDATE track_cards SET stage = ${p.stage} WHERE ${where}`);
}

export async function deleteCard(siteId: string, id: string) {
  await ensure();
  await db.execute(sql`DELETE FROM track_cards WHERE id = ${id}::uuid AND site_id = ${siteId}::uuid`);
}

const ofSite = (siteId: string) => sql`card_id IN (SELECT id FROM track_cards WHERE site_id = ${siteId}::uuid)`;

export async function addItem(siteId: string, cardId: string, text: string) {
  await ensure();
  await db.execute(sql`INSERT INTO track_items (card_id, text) SELECT id, ${text} FROM track_cards WHERE id = ${cardId}::uuid AND site_id = ${siteId}::uuid`);
}
export async function toggleItem(siteId: string, id: string, done: boolean) {
  await ensure();
  await db.execute(sql`UPDATE track_items SET done = ${done} WHERE id = ${id}::uuid AND ${ofSite(siteId)}`);
}
export async function deleteItem(siteId: string, id: string) {
  await ensure();
  await db.execute(sql`DELETE FROM track_items WHERE id = ${id}::uuid AND ${ofSite(siteId)}`);
}
export async function addComment(siteId: string, cardId: string, email: string, name: string, text: string) {
  await ensure();
  await db.execute(sql`INSERT INTO track_comments (card_id, author_email, author_name, text) SELECT id, ${email}, ${name}, ${text} FROM track_cards WHERE id = ${cardId}::uuid AND site_id = ${siteId}::uuid`);
}
export async function deleteComment(siteId: string, id: string, onlyAuthor: string | null) {
  await ensure();
  const author = onlyAuthor ? sql`AND author_email = ${onlyAuthor}` : sql``;
  await db.execute(sql`DELETE FROM track_comments WHERE id = ${id}::uuid AND ${ofSite(siteId)} ${author}`);
}
