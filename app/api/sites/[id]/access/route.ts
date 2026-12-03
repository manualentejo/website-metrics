import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { siteAccess } from "@/db/schema";
import { getViewer } from "@/lib/access";
import { isRole, listSiteMembers, saveSiteMember } from "@/lib/roles";

export const dynamic = "force-dynamic";

async function guard() {
  const viewer = await getViewer();
  return viewer?.owner ? null : NextResponse.json({ error: "Unauthorized" }, { status: 403 });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  return NextResponse.json({ members: await listSiteMembers(id) });
}

// Convida por e-mail ou troca o papel (Editor/Leitor) de quem já tem acesso.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const { email, role } = (await req.json()) as { email?: string; role?: string };
  if (!email || !/^\S+@\S+\.\S+$/.test(email.trim())) return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
  await saveSiteMember(id, email, isRole(role) ? role : "viewer");
  return NextResponse.json({ members: await listSiteMembers(id) });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guard();
  if (denied) return denied;
  const { id } = await params;
  const { email } = (await req.json()) as { email?: string };
  if (email) await db.delete(siteAccess).where(and(eq(siteAccess.siteId, id), eq(siteAccess.email, email.toLowerCase())));
  return NextResponse.json({ members: await listSiteMembers(id) });
}
