import { NextRequest, NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { ClickUpError, connectClickUp, disconnectClickUp, myClickUpTasks, oauthConfigured } from "@/lib/clickup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const unauth = () => NextResponse.json({ error: "Não autenticado" }, { status: 401 });
const message = (e: unknown) => (e instanceof ClickUpError ? e.message : "Não foi possível falar com o ClickUp agora.");

/** Estado da conexão e tarefas em que a pessoa é responsável. Cada um só enxerga o próprio ClickUp. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return unauth();
  const oauth = oauthConfigured();
  try {
    const mine = await myClickUpTasks(viewer.email);
    return NextResponse.json({ oauth, connected: !!mine, username: mine?.username ?? null, tasks: mine?.tasks ?? [] });
  } catch (e) {
    console.error("clickup", e);
    return NextResponse.json({ oauth, connected: true, username: null, tasks: [], error: message(e) });
  }
}

/** Conexão com o token pessoal da própria pessoa. */
export async function POST(req: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return unauth();
  const { token } = (await req.json().catch(() => ({}))) as { token?: string };
  if (!token?.trim().startsWith("pk_")) return NextResponse.json({ error: "O token pessoal do ClickUp começa com pk_." }, { status: 400 });
  try {
    await connectClickUp(viewer.email, token.trim(), "personal");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: message(e) }, { status: 400 });
  }
}

export async function DELETE() {
  const viewer = await getViewer();
  if (!viewer) return unauth();
  await disconnectClickUp(viewer.email);
  return NextResponse.json({ ok: true });
}
