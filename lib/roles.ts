import { cache } from "react";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { ensureFolderAccessTable } from "@/lib/folderAccess";
import type { Viewer } from "@/lib/access";

// Papéis de quem recebe acesso: Leitor só vê; Editor também audita e edita o que foi compartilhado.
// Excluir sites, gerenciar workspaces e convidar pessoas continua só com o dono.
export type Role = "viewer" | "editor";
export const isRole = (v: unknown): v is Role => v === "viewer" || v === "editor";

let ensured = false;
export async function ensureRoleColumns() {
  if (ensured) return;
  await ensureFolderAccessTable();
  await db.execute(sql`ALTER TABLE site_access ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'viewer'`);
  await db.execute(sql`ALTER TABLE folder_access ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'viewer'`);
  ensured = true;
}

type Row = Record<string, unknown>;
const rows = (r: unknown) => r as Row[];

export interface Member {
  email: string;
  role: Role;
}
const member = (r: Row): Member => ({ email: String(r.email), role: r.role === "editor" ? "editor" : "viewer" });

export async function listSiteMembers(siteId: string): Promise<Member[]> {
  await ensureRoleColumns();
  return rows(await db.execute(sql`SELECT email, role FROM site_access WHERE site_id = ${siteId}::uuid ORDER BY created_at`)).map(member);
}

export async function saveSiteMember(siteId: string, email: string, role: Role) {
  await ensureRoleColumns();
  const e = email.trim().toLowerCase();
  const found = rows(await db.execute(sql`UPDATE site_access SET role = ${role} WHERE site_id = ${siteId}::uuid AND email = ${e} RETURNING email`));
  if (!found.length) await db.execute(sql`INSERT INTO site_access (site_id, email, role) VALUES (${siteId}::uuid, ${e}, ${role})`);
}

export async function listFolderMembers(folderId: string): Promise<Member[]> {
  await ensureRoleColumns();
  return rows(await db.execute(sql`SELECT email, role FROM folder_access WHERE folder_id = ${folderId}::uuid ORDER BY created_at`)).map(member);
}

export async function saveFolderMember(folderId: string, email: string, role: Role) {
  await ensureRoleColumns();
  await db.execute(sql`INSERT INTO folder_access (folder_id, email, role) VALUES (${folderId}::uuid, ${email.trim().toLowerCase()}, ${role})
    ON CONFLICT (folder_id, email) DO UPDATE SET role = EXCLUDED.role`);
}

/** O que este e-mail pode editar. cache(): uma leitura por requisição. */
export const getEditScope = cache(async (viewer: Viewer): Promise<{ all: boolean; sites: Set<string>; folders: Set<string> }> => {
  if (viewer.owner) return { all: true, sites: new Set(), folders: new Set() };
  await ensureRoleColumns();
  const email = viewer.email.toLowerCase();
  const sitesRows = rows(
    await db.execute(sql`
      SELECT s.id::text AS id FROM site_access a JOIN sites s ON s.id = a.site_id
        WHERE lower(a.email) = ${email} AND a.role = 'editor' AND s.visibility = 'shared'
      UNION
      SELECT s.id::text AS id FROM folder_access f JOIN sites s ON s.folder_id = f.folder_id
        WHERE f.email = ${email} AND f.role = 'editor'`)
  );
  const folderRows = rows(await db.execute(sql`SELECT folder_id::text AS id FROM folder_access WHERE email = ${email} AND role = 'editor'`));
  return { all: false, sites: new Set(sitesRows.map((r) => String(r.id))), folders: new Set(folderRows.map((r) => String(r.id))) };
});

export async function canEditSite(viewer: Viewer, siteId: string) {
  const s = await getEditScope(viewer);
  return s.all || s.sites.has(siteId);
}

export async function canEditFolder(viewer: Viewer, folderId: string) {
  const s = await getEditScope(viewer);
  return s.all || s.folders.has(folderId);
}
