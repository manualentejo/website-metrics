import { notFound, redirect } from "next/navigation";
import AddSiteBar from "@/components/AddSiteBar";
import WebsiteInventory from "@/components/overview/WebsiteInventory";
import ShareWorkspaceButton from "@/components/ShareWorkspaceButton";
import WorkspaceActions from "@/components/WorkspaceActions";
import { Page } from "@/components/ui/Page";
import { getViewer } from "@/lib/access";
import { loadInventory } from "@/lib/inventory";
import { getDevice } from "@/lib/device";
import { getEditScope } from "@/lib/roles";
import { getFolderIcons } from "@/lib/folderIcons";
import WorkspaceIcon from "@/components/WorkspaceIcon";

export const dynamic = "force-dynamic";

// Um workspace: mesma lista e comparação da página Sites, só com os sites do grupo.
export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const device = await getDevice();
  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const [{ rows: all, folders }, folderIcons] = await Promise.all([loadInventory(viewer), getFolderIcons().catch(() => ({}) as Record<string, string>)]);
  const scope = await getEditScope(viewer);
  const folder = folders.find((f) => f.id === id);
  if (!folder) notFound();
  const rows = all.filter((r) => r.folderId === id);
  if (!viewer.owner && rows.length === 0) notFound();

  return (
    <Page
      title={
        <span className="flex items-center gap-2.5">
          <WorkspaceIcon icon={folderIcons[id]} className="size-6 text-text-sub-600" />
          {folder.name}
        </span>
      }
      subtitle="Sites deste workspace. Compare as notas por dispositivo."
      actions={
        viewer.owner && (
          <div className="flex flex-wrap items-center gap-2">
            <ShareWorkspaceButton folder={{ id, name: folder.name }} />
            <WorkspaceActions
              folder={{ id, name: folder.name, icon: folderIcons[id] ?? "folder" }}
              siteCount={rows.length}
              candidates={all.filter((r) => r.folderId !== id).map((r) => ({ id: r.id, name: r.name, url: r.url, folderName: r.folder }))}
            />
          </div>
        )
      }
    >
      {(scope.all || scope.folders.has(id)) && <AddSiteBar folders={viewer.owner ? folders : [folder]} defaultFolderId={id} />}
      <WebsiteInventory rows={rows} owner={viewer.owner} editableIds={[...scope.sites]} initialDevice={device} showWorkspace={false} />
    </Page>
  );
}
