import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { todayKey } from "@/lib/trackingTypes";
import type { ClickUpTask } from "@/lib/clickupTypes";

// Conexão de cada pessoa com o ClickUp (somente leitura): guarda o token cifrado e busca as
// tarefas em que ela é responsável.
const API = "https://api.clickup.com/api/v2";

export const oauthConfigured = () => Boolean(process.env.CLICKUP_CLIENT_ID && process.env.CLICKUP_CLIENT_SECRET);

type Kind = "oauth" | "personal";

const key = () => {
  const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET não configurado.");
  return createHash("sha256").update(`clickup:${secret}`).digest();
};
function encrypt(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}
function decrypt(value: string) {
  const [iv, tag, data] = value.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}

let ensured = false;
async function ensure() {
  if (ensured) return;
  await db.execute(sql`CREATE TABLE IF NOT EXISTS clickup_accounts (email text PRIMARY KEY, token text NOT NULL, kind text NOT NULL, user_id text NOT NULL, username text NOT NULL, connected_at timestamptz NOT NULL DEFAULT now())`);
  ensured = true;
}

export class ClickUpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call(path: string, token: string, kind: Kind) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: kind === "oauth" ? `Bearer ${token}` : token },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 401) throw new ClickUpError(401, "O ClickUp recusou o acesso. Conecte novamente.");
  if (res.status === 429) throw new ClickUpError(429, "O ClickUp limitou as consultas. Tente de novo em um minuto.");
  if (!res.ok) throw new ClickUpError(res.status, `O ClickUp respondeu com erro (${res.status}).`);
  return res.json();
}

/** Valida o token no ClickUp e guarda a conexão desta pessoa. */
export async function connectClickUp(email: string, token: string, kind: Kind) {
  const { user } = await call("/user", token, kind);
  await ensure();
  await db.execute(sql`INSERT INTO clickup_accounts (email, token, kind, user_id, username)
    VALUES (${email.toLowerCase()}, ${encrypt(token)}, ${kind}, ${String(user.id)}, ${String(user.username ?? user.email)})
    ON CONFLICT (email) DO UPDATE SET token = EXCLUDED.token, kind = EXCLUDED.kind, user_id = EXCLUDED.user_id, username = EXCLUDED.username, connected_at = now()`);
}

export async function exchangeCode(code: string) {
  const res = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.CLICKUP_CLIENT_ID, client_secret: process.env.CLICKUP_CLIENT_SECRET, code }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) throw new ClickUpError(res.status, "O ClickUp não concluiu o login.");
  return String(data.access_token);
}

async function account(email: string) {
  await ensure();
  const r = (await db.execute(sql`SELECT token, kind, user_id, username FROM clickup_accounts WHERE email = ${email.toLowerCase()}`)) as unknown as { token: string; kind: Kind; user_id: string; username: string }[];
  return r[0] ?? null;
}

export async function clickUpUsername(email: string) {
  return (await account(email))?.username ?? null;
}

export async function disconnectClickUp(email: string) {
  await ensure();
  await db.execute(sql`DELETE FROM clickup_accounts WHERE email = ${email.toLowerCase()}`);
}

interface RawTask {
  id: string;
  name: string;
  url: string;
  due_date: string | null;
  status?: { status?: string; color?: string };
  priority?: { priority?: string } | number | null;
  list?: { name?: string };
}

const PRIORITY = ["urgent", "high", "normal", "low"];
const MAX_PAGES = 3; // até 300 tarefas abertas por workspace

/** Tarefas abertas em que a pessoa conectada é responsável, em todos os workspaces autorizados. */
export async function myClickUpTasks(email: string): Promise<{ username: string; tasks: ClickUpTask[] } | null> {
  const a = await account(email);
  if (!a) return null;
  const token = decrypt(a.token);
  const { teams } = await call("/team", token, a.kind);
  const perTeam = await Promise.all(
    (teams as { id: string; name: string }[]).map(async (team) => {
      const out: ClickUpTask[] = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const q = new URLSearchParams({ "assignees[]": a.user_id, subtasks: "true", include_closed: "false", order_by: "due_date", page: String(page) });
        const { tasks } = (await call(`/team/${team.id}/task?${q}`, token, a.kind)) as { tasks: RawTask[] };
        for (const t of tasks) {
          const p = typeof t.priority === "number" ? PRIORITY[t.priority - 1] : t.priority?.priority;
          out.push({
            id: t.id,
            name: t.name,
            url: t.url,
            status: t.status?.status ?? "",
            statusColor: t.status?.color ?? null,
            priority: p ?? null,
            due: t.due_date ? todayKey(new Date(Number(t.due_date))) : null,
            list: t.list?.name ?? "",
            workspace: team.name,
          });
        }
        if (tasks.length < 100) break;
      }
      return out;
    })
  );
  return { username: a.username, tasks: perTeam.flat() };
}
