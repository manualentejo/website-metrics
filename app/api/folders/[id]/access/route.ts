import { NextRequest, NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { removeFolderAccess } from "@/lib/folderAccess";
import { isRole, listFolderMembers, saveFolderMember } from "@/lib/roles";

export const dynamic = "force-dynamic";

async function guard() {
  const viewer = await getViewer();
  return viewer?.owner ? null : NextResponse.json({ error: "Unauthorized" }, { status: 403 });
}

// Lista, concede (ou troca o papel) e remove o acesso de uma pessoa a um workspace inteiro. Só o dono.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  return NextResponse.json({ members: await listFolderMembers(id) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const { email, role } = (await req.json()) as { email?: string; role?: string };
  if (!email || !/^\S+@\S+\.\S+$/.test(email.trim())) return NextResponse.json({ error: "E-mail inválido." }, { status: 400 });
  await saveFolderMember(id, email, isRole(role) ? role : "viewer");
  return NextResponse.json({ members: await listFolderMembers(id) });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const { email } = (await req.json()) as { email?: string };
  if (email) await removeFolderAccess(id, email);
  return NextResponse.json({ members: await listFolderMembers(id) });
}
