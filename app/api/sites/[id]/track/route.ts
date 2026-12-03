import { NextRequest, NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { visibleSites } from "@/lib/insights";
import { getProfile } from "@/lib/profile";
import { canEditSite } from "@/lib/roles";
import { addCard, addComment, addItem, deleteCard, deleteComment, deleteItem, getBoard, startTracking, toggleItem, updateCard, type CardPatch } from "@/lib/tracking";
import { isPriority, isStage, isStatus } from "@/lib/trackingTypes";

export const dynamic = "force-dynamic";

const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Todas as mudanças do acompanhamento de um site. Só quem pode editar o site; devolve o quadro atualizado.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const { id: siteId } = await params;
  if (!(await visibleSites(viewer)).some((s) => s.id === siteId) || !(await canEditSite(viewer, siteId))) {
    return NextResponse.json({ error: "Você tem acesso só para leitura." }, { status: 403 });
  }
  const b = (await req.json()) as Record<string, unknown>;
  const bad = () => NextResponse.json({ error: "Dados inválidos" }, { status: 400 });

  switch (b.action) {
    case "start":
      await startTracking(siteId);
      break;
    case "addCard": {
      const title = str(b.title, 120);
      if (!isStage(b.stage) || !title) return bad();
      await addCard(siteId, {
        stage: b.stage,
        title,
        status: isStatus(b.status) ? b.status : "todo",
        priority: isPriority(b.priority) ? b.priority : null,
        due: typeof b.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.due) ? b.due : null,
        assignee: str(b.assignee, 40) || null,
      });
      break;
    }
    case "updateCard": {
      if (!isId(b.cardId)) return bad();
      const p: CardPatch = {};
      if (b.title !== undefined && str(b.title, 120)) p.title = str(b.title, 120);
      if (b.description !== undefined) p.description = str(b.description, 4000);
      if (b.assignee !== undefined) p.assignee = str(b.assignee, 40) || null;
      if (b.due !== undefined) p.due = typeof b.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.due) ? b.due : null;
      if (typeof b.done === "boolean") p.done = b.done;
      if (isStage(b.stage)) p.stage = b.stage;
      if (isStatus(b.status)) p.status = b.status;
      if (b.priority !== undefined) p.priority = isPriority(b.priority) ? b.priority : null;
      await updateCard(siteId, b.cardId, p);
      break;
    }
    case "deleteCard":
      if (!isId(b.cardId)) return bad();
      await deleteCard(siteId, b.cardId);
      break;
    case "addItem": {
      const text = str(b.text, 200);
      if (!isId(b.cardId) || !text) return bad();
      await addItem(siteId, b.cardId, text);
      break;
    }
    case "toggleItem":
      if (!isId(b.itemId)) return bad();
      await toggleItem(siteId, b.itemId, b.done === true);
      break;
    case "deleteItem":
      if (!isId(b.itemId)) return bad();
      await deleteItem(siteId, b.itemId);
      break;
    case "addComment": {
      const text = str(b.text, 2000);
      if (!isId(b.cardId) || !text) return bad();
      const profile = await getProfile(viewer.email).catch(() => ({}) as { nickname?: string | null; name?: string | null });
      await addComment(siteId, b.cardId, viewer.email, profile.nickname || profile.name || viewer.name || viewer.email.split("@")[0], text);
      break;
    }
    case "deleteComment":
      if (!isId(b.commentId)) return bad();
      await deleteComment(siteId, b.commentId, viewer.owner ? null : viewer.email);
      break;
    default:
      return bad();
  }
  return NextResponse.json({ cards: await getBoard(siteId) });
}
