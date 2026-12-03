import { redirect } from "next/navigation";
import ProjectsDashboard, { type Project } from "@/components/projects/ProjectsDashboard";
import { getViewer } from "@/lib/access";
import { getDevice } from "@/lib/device";
import { loadInventory } from "@/lib/inventory";
import { getProfile } from "@/lib/profile";
import { getEditScope } from "@/lib/roles";
import { getAllCards } from "@/lib/tracking";

export const dynamic = "force-dynamic";

/** Todos os projetos num lugar só: tarefas, andamento e atalhos para as ferramentas de cada um. */
export default async function ProjectsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const [{ rows, folders }, cards, scope, profile, device] = await Promise.all([
    loadInventory(viewer),
    getAllCards(),
    getEditScope(viewer),
    getProfile(viewer.email).catch(() => ({ nickname: null, name: null })),
    getDevice(),
  ]);

  const projects: Project[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    url: r.url,
    folder: r.folder,
    canEdit: scope.all || scope.sites.has(r.id),
    performance: r.m[device].p.v,
    seo: r.m[device].s.v,
    geo: r.geo,
  }));
  const visible = new Set(projects.map((p) => p.id));
  // nomes pelos quais a pessoa pode aparecer como responsável
  const myNames = [profile.nickname, profile.name, viewer.name, profile.name?.split(" ")[0], viewer.name?.split(" ")[0]]
    .filter((n): n is string => !!n)
    .map((n) => n.trim().toLowerCase());

  return (
    <ProjectsDashboard
      projects={projects}
      cards={cards.filter((c) => visible.has(c.siteId))}
      myNames={myNames}
      folders={viewer.owner ? folders : folders.filter((f) => scope.folders.has(f.id))}
      canCreate={viewer.owner || scope.folders.size > 0}
      owner={viewer.owner}
    />
  );
}
