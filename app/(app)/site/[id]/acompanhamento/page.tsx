import SiteWorkspace, { requireSite } from "@/components/site/SiteWorkspace";
import TrackBoard from "@/components/track/TrackBoard";
import { canEditSite } from "@/lib/roles";
import { getBoard } from "@/lib/tracking";

export const dynamic = "force-dynamic";

export default async function SiteTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { viewer } = await requireSite(id);
  const [cards, canEdit] = await Promise.all([getBoard(id), canEditSite(viewer, id)]);

  return (
    <SiteWorkspace siteId={id} tab="tracking">
      <TrackBoard siteId={id} initial={cards} canEdit={canEdit} me={viewer.email} isOwner={viewer.owner} />
    </SiteWorkspace>
  );
}
